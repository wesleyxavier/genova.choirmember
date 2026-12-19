//! Business rules of the choir catalog: choir profile, notices, presentations
//! and songs. Pure code: no axum, no mongodb, no I/O.

pub mod access;
pub mod choir;
pub mod dates;
pub mod notice;
pub mod patch;
pub mod presentation;
pub mod song;

use serde::{Deserialize, Deserializer};

/// Choir used when the request does not name one.
pub const DEFAULT_CHOIR_ID: &str = "default";
/// Longest accepted business id (`id` field).
pub const MAX_ID_LENGTH: usize = 200;

/// `choirId` query or body value: trimmed, `default` when empty.
pub fn resolve_choir_id(raw: Option<&str>) -> String {
    raw.map(str::trim)
        .filter(|v| !v.is_empty())
        .unwrap_or(DEFAULT_CHOIR_ID)
        .to_string()
}

/// Client supplied id: empty means "none" (same as the legacy `if (body.id)`).
pub fn client_id(raw: Option<String>) -> Option<String> {
    raw.filter(|v| !v.is_empty())
}

pub(crate) fn lenient_vec<'de, D, T>(deserializer: D) -> Result<Vec<T>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    Ok(Option::<Vec<T>>::deserialize(deserializer)?.unwrap_or_default())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn choir_id_defaults_and_trims() {
        assert_eq!(resolve_choir_id(None), "default");
        assert_eq!(resolve_choir_id(Some("   ")), "default");
        assert_eq!(resolve_choir_id(Some(" ipb ")), "ipb");
    }

    #[test]
    fn empty_client_id_means_none() {
        assert_eq!(client_id(Some(String::new())), None);
        assert_eq!(client_id(Some("a".into())), Some("a".into()));
    }
}
