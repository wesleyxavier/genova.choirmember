use time::{Duration, OffsetDateTime};

pub const MAX_FAILED_ATTEMPTS: u32 = 5;
pub const BLOCK_DURATION: Duration = Duration::minutes(1);
/// Failures older than this window are forgotten when nothing blocks the key.
pub const ATTEMPT_WINDOW: Duration = Duration::minutes(15);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RateLimitEntry {
    pub attempts: u32,
    pub blocked_until: Option<OffsetDateTime>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RateLimitStatus {
    pub blocked: bool,
    pub retry_after_seconds: i64,
    pub remaining_attempts: u32,
}

impl RateLimitStatus {
    pub fn open(remaining_attempts: u32) -> Self {
        Self { blocked: false, retry_after_seconds: 0, remaining_attempts }
    }
}

impl RateLimitEntry {
    /// Status of an entry at `now`. An expired block counts as a clean slate.
    pub fn status(&self, now: OffsetDateTime) -> RateLimitStatus {
        if let Some(until) = self.blocked_until {
            if until > now {
                let millis = (until - now).whole_milliseconds();
                let seconds = ((millis + 999) / 1000).max(1) as i64;
                return RateLimitStatus { blocked: true, retry_after_seconds: seconds, remaining_attempts: 0 };
            }
            return RateLimitStatus::open(MAX_FAILED_ATTEMPTS);
        }
        RateLimitStatus::open(MAX_FAILED_ATTEMPTS.saturating_sub(self.attempts))
    }

    /// Entry after one more failure at `now`.
    pub fn register_failure(&self, now: OffsetDateTime) -> RateLimitEntry {
        let base = match self.blocked_until {
            Some(until) if until <= now => 0,
            _ => self.attempts,
        };
        let attempts = base + 1;
        let blocked_until = (attempts >= MAX_FAILED_ATTEMPTS).then(|| now + BLOCK_DURATION);
        RateLimitEntry { attempts, blocked_until }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn now() -> OffsetDateTime {
        OffsetDateTime::from_unix_timestamp(1_800_000_000).unwrap()
    }

    #[test]
    fn fifth_failure_blocks_for_60_seconds() {
        let mut entry = RateLimitEntry { attempts: 0, blocked_until: None };
        for _ in 0..4 {
            entry = entry.register_failure(now());
            assert!(!entry.status(now()).blocked);
        }
        entry = entry.register_failure(now());
        assert_eq!(entry.blocked_until, Some(now() + Duration::seconds(60)));
        let status = entry.status(now());
        assert!(status.blocked);
        assert_eq!(status.retry_after_seconds, 60);
    }

    #[test]
    fn remaining_attempts_count_down() {
        let entry = RateLimitEntry { attempts: 2, blocked_until: None };
        assert_eq!(entry.status(now()).remaining_attempts, 3);
    }

    #[test]
    fn block_expires_after_one_minute() {
        let entry = RateLimitEntry { attempts: 5, blocked_until: Some(now() + BLOCK_DURATION) };
        assert!(entry.status(now() + Duration::seconds(59)).blocked);
        assert!(!entry.status(now() + Duration::seconds(61)).blocked);
    }

    #[test]
    fn failure_after_expired_block_restarts_the_count() {
        let entry = RateLimitEntry { attempts: 5, blocked_until: Some(now()) };
        let next = entry.register_failure(now() + Duration::seconds(5));
        assert_eq!(next.attempts, 1);
        assert_eq!(next.blocked_until, None);
    }
}
