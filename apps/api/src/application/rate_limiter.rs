use std::sync::Arc;

use sha2::{Digest, Sha256};

use super::clock::Clock;
use super::error::RepoResult;
use super::ports::RateLimitStore;
use crate::domain::rate_limit::{RateLimitStatus, MAX_FAILED_ATTEMPTS};

/// Rate limit by `(IP, email)`: one device's mistakes never block other
/// people on the same account or the same network.
pub struct RateLimiter {
    store: Arc<dyn RateLimitStore>,
    clock: Arc<dyn Clock>,
}

impl RateLimiter {
    pub fn new(store: Arc<dyn RateLimitStore>, clock: Arc<dyn Clock>) -> Self {
        Self { store, clock }
    }

    /// Bounded, non-reversible store key. The email is not stored in clear.
    pub fn key(ip: &str, email: &str) -> String {
        let mut hasher = Sha256::new();
        hasher.update(ip.as_bytes());
        hasher.update([0u8]);
        hasher.update(email.as_bytes());
        hex::encode(hasher.finalize())
    }

    pub async fn check(&self, key: &str) -> RepoResult<RateLimitStatus> {
        let now = self.clock.now();
        match self.store.get(key).await? {
            None => Ok(RateLimitStatus::open(MAX_FAILED_ATTEMPTS)),
            Some(entry) => {
                let status = entry.status(now);
                if entry.blocked_until.is_some() && !status.blocked {
                    self.store.delete(key).await?;
                }
                Ok(status)
            }
        }
    }

    pub async fn record_failure(&self, key: &str) -> RepoResult<RateLimitStatus> {
        let now = self.clock.now();
        let entry = self.store.record_failure(key, now).await?;
        Ok(entry.status(now))
    }

    pub async fn reset(&self, key: &str) -> RepoResult<()> {
        self.store.delete(key).await
    }
}
