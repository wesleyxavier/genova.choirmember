use serde::{Deserialize, Serialize};

pub const MAX_NOTICE_LENGTH: usize = 200;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Notice {
    pub id: String,
    #[serde(default)]
    pub choir_id: String,
    pub text: String,
    #[serde(default = "default_active")]
    pub active: bool,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

fn default_active() -> bool {
    true
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum NoticeTextError {
    Required,
    TooLong,
}

impl NoticeTextError {
    pub fn message(&self) -> String {
        match self {
            NoticeTextError::Required => "Notice text is required".to_string(),
            NoticeTextError::TooLong => {
                format!("Notice text must be at most {MAX_NOTICE_LENGTH} characters")
            }
        }
    }
}

/// Trims the text and checks 1 to 200 characters (UTF-16 units, like JavaScript).
pub fn validate_text(text: &str) -> Result<String, NoticeTextError> {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return Err(NoticeTextError::Required);
    }
    if trimmed.encode_utf16().count() > MAX_NOTICE_LENGTH {
        return Err(NoticeTextError::TooLong);
    }
    Ok(trimmed.to_string())
}

/// Corista sees only active notices; the conductor sees all.
pub fn visible_to(notices: Vec<Notice>, conductor_view: bool) -> Vec<Notice> {
    if conductor_view {
        notices
    } else {
        notices.into_iter().filter(|n| n.active).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_is_trimmed_and_required() {
        assert_eq!(validate_text("  hello  ").unwrap(), "hello");
        assert_eq!(validate_text("   "), Err(NoticeTextError::Required));
        assert_eq!(validate_text(""), Err(NoticeTextError::Required));
    }

    #[test]
    fn text_has_a_200_character_limit() {
        assert!(validate_text(&"a".repeat(200)).is_ok());
        assert_eq!(validate_text(&"a".repeat(201)), Err(NoticeTextError::TooLong));
        assert_eq!(
            NoticeTextError::TooLong.message(),
            "Notice text must be at most 200 characters"
        );
    }

    #[test]
    fn chorister_only_sees_active_notices() {
        let mk = |id: &str, active| Notice {
            id: id.into(),
            choir_id: "default".into(),
            text: "x".into(),
            active,
            created_at: String::new(),
            updated_at: String::new(),
        };
        let all = vec![mk("a", true), mk("b", false)];
        assert_eq!(visible_to(all.clone(), true).len(), 2);
        assert_eq!(visible_to(all, false).len(), 1);
    }
}
