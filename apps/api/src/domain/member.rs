//! Member allowlist entity and pure authorization rules.

use crate::domain::session::Role;

pub const MAX_MEMBER_EMAIL_LEN: usize = 254;
pub const BOOTSTRAP_MEMBER_ID: &str = "bootstrap";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Member {
    pub id: String,
    pub choir_id: String,
    pub email: String,
    pub role: Role,
    pub display_name: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

pub fn normalize_member_email(email: &str) -> String {
    email.trim().to_lowercase()
}

/// Validates and returns the normalized email address.
pub fn validate_member_email(raw: &str) -> Result<String, &'static str> {
    let email = normalize_member_email(raw);
    if email.is_empty() {
        return Err("Email is required");
    }
    if email.len() > MAX_MEMBER_EMAIL_LEN {
        return Err("Email must be at most 254 characters");
    }
    if email.chars().any(char::is_whitespace) {
        return Err("Email must not contain whitespace");
    }
    let Some((local, domain)) = email.split_once('@') else {
        return Err("Email must contain '@'");
    };
    if local.is_empty() || domain.is_empty() || domain.contains('@') {
        return Err("Email format is invalid");
    }
    if !domain.contains('.') || domain.starts_with('.') || domain.ends_with('.') {
        return Err("Email domain is invalid");
    }
    Ok(email)
}

pub fn is_bootstrap_email(email: &str, bootstrap_email: Option<&str>) -> bool {
    let Some(bootstrap) = bootstrap_email.map(normalize_member_email).filter(|s| !s.is_empty()) else {
        return false;
    };
    normalize_member_email(email) == bootstrap
}

/// Counts effective conductors: persisted `conductor` members plus `REGENTE_EMAIL`
/// when configured and not already persisted as a `conductor`.
pub fn effective_conductor_count(members: &[Member], bootstrap_email: Option<&str>) -> usize {
    let mut count = members.iter().filter(|m| m.role == Role::Conductor).count();
    if let Some(bootstrap) = bootstrap_email.map(normalize_member_email).filter(|s| !s.is_empty()) {
        let already_conductor = members
            .iter()
            .any(|m| m.role == Role::Conductor && normalize_member_email(&m.email) == bootstrap);
        if !already_conductor {
            count += 1;
        }
    }
    count
}

/// Returns `true` when changing `target` to `new_role` is permitted.
/// Forbids revoking the bootstrap email's conductor access or leaving 0 conductors.
pub fn can_demote_member(
    members: &[Member],
    target: &Member,
    new_role: Role,
    bootstrap_email: Option<&str>,
) -> bool {
    if new_role == Role::Conductor || target.role != Role::Conductor {
        return true;
    }
    if is_bootstrap_email(&target.email, bootstrap_email) {
        return false;
    }
    effective_conductor_count(members, bootstrap_email) > 1
}

/// Returns `true` when deleting `target` is permitted.
/// Forbids deleting the bootstrap email record or the last effective conductor.
pub fn can_delete_member(
    members: &[Member],
    target: &Member,
    bootstrap_email: Option<&str>,
) -> bool {
    if is_bootstrap_email(&target.email, bootstrap_email) {
        return false;
    }
    if target.role != Role::Conductor {
        return true;
    }
    effective_conductor_count(members, bootstrap_email) > 1
}

#[cfg(test)]
mod tests {
    use super::*;

    fn member(id: &str, email: &str, role: Role) -> Member {
        Member {
            id: id.into(),
            choir_id: "default".into(),
            email: normalize_member_email(email),
            role,
            display_name: None,
            created_at: "2026-12-21T00:00:00.000Z".into(),
            updated_at: "2026-12-21T00:00:00.000Z".into(),
        }
    }

    #[test]
    fn normalizes_and_validates_email() {
        assert_eq!(
            validate_member_email("  Maria.Silva@Gmail.COM  "),
            Ok("maria.silva@gmail.com".to_string())
        );
        assert!(validate_member_email("").is_err());
        assert!(validate_member_email("   ").is_err());
        assert!(validate_member_email("invalid").is_err());
        assert!(validate_member_email("a@b@c.com").is_err());
        assert!(validate_member_email("a b@c.com").is_err());
        assert!(validate_member_email("@domain.com").is_err());
        assert!(validate_member_email("user@").is_err());
        assert!(validate_member_email("user@localhost").is_err());
        assert!(validate_member_email("user@.com").is_err());
        assert!(validate_member_email("user@domain.").is_err());
        let long = format!("{}@example.com", "a".repeat(250));
        assert!(validate_member_email(&long).is_err());
    }

    #[test]
    fn bootstrap_email_check_is_case_insensitive() {
        assert!(is_bootstrap_email("Regente@Coral.ORG", Some(" regente@coral.org ")));
        assert!(!is_bootstrap_email("other@coral.org", Some("regente@coral.org")));
        assert!(!is_bootstrap_email("regente@coral.org", None));
    }

    #[test]
    fn effective_conductor_count_deduplicates_bootstrap() {
        let m1 = member("1", "regente@coral.org", Role::Conductor);
        let m2 = member("2", "outro@coral.org", Role::Conductor);
        let m3 = member("3", "coral@coral.org", Role::Chorister);

        assert_eq!(effective_conductor_count(&[], None), 0);
        assert_eq!(effective_conductor_count(&[], Some("regente@coral.org")), 1);
        assert_eq!(effective_conductor_count(&[m1.clone()], Some("regente@coral.org")), 1);
        assert_eq!(effective_conductor_count(&[m1.clone(), m2.clone()], Some("regente@coral.org")), 2);
        assert_eq!(effective_conductor_count(&[m2, m3], Some("regente@coral.org")), 2);
    }

    #[test]
    fn protects_last_conductor_and_bootstrap_from_demote_or_delete() {
        let only = member("1", "only@coral.org", Role::Conductor);
        assert!(!can_demote_member(&[only.clone()], &only, Role::Chorister, None));
        assert!(!can_delete_member(&[only.clone()], &only, None));
        assert!(can_demote_member(&[only.clone()], &only, Role::Conductor, None));

        // With distinct bootstrap email, the persisted conductor can be demoted or deleted.
        assert!(can_demote_member(&[only.clone()], &only, Role::Chorister, Some("boot@coral.org")));
        assert!(can_delete_member(&[only.clone()], &only, Some("boot@coral.org")));

        // Bootstrap email itself can never be demoted or deleted even when another conductor exists.
        let boot = member("2", "boot@coral.org", Role::Conductor);
        let list = vec![only.clone(), boot.clone()];
        assert!(!can_demote_member(&list, &boot, Role::Chorister, Some("boot@coral.org")));
        assert!(!can_delete_member(&list, &boot, Some("boot@coral.org")));
        assert!(can_demote_member(&list, &only, Role::Chorister, Some("boot@coral.org")));
        assert!(can_delete_member(&list, &only, Some("boot@coral.org")));

        // Chorister can always be deleted.
        let chorister = member("3", "c@coral.org", Role::Chorister);
        assert!(can_delete_member(&[only, chorister.clone()], &chorister, None));
    }
}
