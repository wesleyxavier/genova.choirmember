use time::Duration;

/// Time to live of a stored idempotency key.
pub const IDEMPOTENCY_TTL: Duration = Duration::hours(24);
pub const MAX_KEY_LENGTH: usize = 255;

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct IdempotencyScope {
    pub user_id: String,
    pub route: String,
    pub key: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredResponse {
    pub status: u16,
    pub content_type: Option<String>,
    pub body: Vec<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum BeginOutcome {
    /// The caller won the key and must run the handler.
    Started,
    /// A finished request with the same body exists. Replay its response.
    Replay(StoredResponse),
    /// The key exists with a different body.
    BodyMismatch,
    /// Another request holds the key and has not finished.
    InProgress,
}

/// A key is printable ASCII, 1 to 255 characters.
pub fn is_valid_key(key: &str) -> bool {
    !key.is_empty()
        && key.len() <= MAX_KEY_LENGTH
        && key.bytes().all(|b| (0x21..=0x7e).contains(&b))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_keys() {
        assert!(is_valid_key("abc-123"));
        assert!(!is_valid_key(""));
        assert!(!is_valid_key("has space"));
        assert!(!is_valid_key(&"a".repeat(256)));
    }
}
