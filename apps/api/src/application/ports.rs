//! Traits implemented by `infrastructure`.

use async_trait::async_trait;
use time::OffsetDateTime;

use super::error::RepoResult;
use crate::domain::idempotency::{BeginOutcome, IdempotencyScope, StoredResponse};
use crate::domain::rate_limit::RateLimitEntry;
use crate::domain::session::{Renewal, Session, ViewMode};

#[async_trait]
pub trait SessionRepository: Send + Sync {
    /// Revokes the session of the same `(email, device_id)`, enforces the cap
    /// of `max_sessions` per account (revoking the least recently active) and
    /// stores the new session.
    async fn create(&self, session: &Session, max_sessions: u32) -> RepoResult<()>;
    async fn find(&self, id_hash: &str) -> RepoResult<Option<Session>>;
    /// Sets `last_activity_at`. When `renewal` is set, tries to move
    /// `expires_at` atomically: only one concurrent caller wins the renewal.
    /// Returns the stored session after the update, or `None` if it is gone.
    async fn touch(
        &self,
        id_hash: &str,
        now: OffsetDateTime,
        renewal: Option<Renewal>,
    ) -> RepoResult<Option<Session>>;
    async fn set_mode(&self, id_hash: &str, mode: ViewMode) -> RepoResult<Option<Session>>;
    async fn delete(&self, id_hash: &str) -> RepoResult<()>;
    /// Deletes sessions with `expires_at <= now` and returns the removed count.
    async fn delete_expired(&self, now: OffsetDateTime) -> RepoResult<u64>;
}

#[async_trait]
pub trait RateLimitStore: Send + Sync {
    async fn get(&self, key: &str) -> RepoResult<Option<RateLimitEntry>>;
    /// Registers one failure atomically and returns the resulting entry.
    async fn record_failure(&self, key: &str, now: OffsetDateTime) -> RepoResult<RateLimitEntry>;
    async fn delete(&self, key: &str) -> RepoResult<()>;
}

#[async_trait]
pub trait IdempotencyStore: Send + Sync {
    /// Claims the key (state `in_progress`) when it is free.
    async fn begin(
        &self,
        scope: &IdempotencyScope,
        body_hash: &str,
        now: OffsetDateTime,
    ) -> RepoResult<BeginOutcome>;
    async fn complete(&self, scope: &IdempotencyScope, response: &StoredResponse) -> RepoResult<()>;
    /// Drops the claim so the client can retry.
    async fn release(&self, scope: &IdempotencyScope) -> RepoResult<()>;
}

/// Keyed hash of the opaque session id.
pub trait SessionIdHasher: Send + Sync {
    fn hash(&self, session_id: &str) -> String;
}

/// Verified identity returned by an external social auth provider (e.g. Appwrite).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SocialIdentity {
    pub email: String,
    pub email_verified: bool,
    pub display_name: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SocialVerifyError {
    InvalidJwt,
    ProviderUnavailable,
}

#[async_trait]
pub trait SocialAuthVerifier: Send + Sync {
    async fn verify_jwt(&self, jwt: &str) -> Result<SocialIdentity, SocialVerifyError>;
}

/// Minimal authenticated read to keep a free-tier social auth provider active.
#[async_trait]
pub trait SocialAuthKeepalive: Send + Sync {
    /// Error messages MUST be sanitized and never contain API keys or secrets.
    async fn ping(&self) -> Result<(), String>;
}
