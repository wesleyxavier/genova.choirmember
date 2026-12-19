use hmac::{Hmac, KeyInit, Mac};
use sha2::Sha256;

use crate::application::ports::SessionIdHasher;

/// `HMAC-SHA256(session_id, SESSION_SECRET)`, hex encoded.
pub struct HmacSessionIdHasher {
    secret: Vec<u8>,
}

impl HmacSessionIdHasher {
    pub fn new(secret: &str) -> Self {
        Self { secret: secret.as_bytes().to_vec() }
    }
}

impl SessionIdHasher for HmacSessionIdHasher {
    fn hash(&self, session_id: &str) -> String {
        let mut mac = <Hmac<Sha256> as KeyInit>::new_from_slice(&self.secret)
            .expect("HMAC accepts keys of any length");
        mac.update(session_id.as_bytes());
        hex::encode(mac.finalize().into_bytes())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_differs_from_the_raw_id_and_is_stable() {
        let hasher = HmacSessionIdHasher::new("0123456789abcdef0123456789abcdef");
        let a = hasher.hash("raw-id");
        assert_ne!(a, "raw-id");
        assert_eq!(a, hasher.hash("raw-id"));
        assert_eq!(a.len(), 64);
    }

    #[test]
    fn hash_depends_on_the_secret() {
        let a = HmacSessionIdHasher::new("0123456789abcdef0123456789abcdef").hash("x");
        let b = HmacSessionIdHasher::new("fedcba9876543210fedcba9876543210").hash("x");
        assert_ne!(a, b);
    }
}
