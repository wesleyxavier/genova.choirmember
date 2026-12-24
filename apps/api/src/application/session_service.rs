use std::sync::Arc;

use base64::Engine;
use rand::RngExt;
use time::OffsetDateTime;

use super::clock::Clock;
use super::error::{RepoResult, RepositoryError};
use super::ports::{SessionIdHasher, SessionRepository};
use crate::domain::session::{
    expiry_for, ClientMode, Role, Session, SessionDecision, ViewMode,
};

#[derive(Debug)]
pub enum AuthError {
    /// Missing, unknown or expired session.
    Unauthorized,
    Forbidden,
    Repository(RepositoryError),
}

impl From<RepositoryError> for AuthError {
    fn from(value: RepositoryError) -> Self {
        AuthError::Repository(value)
    }
}

pub struct NewSession {
    pub role: Role,
    pub email: String,
    pub client_mode: ClientMode,
    pub device_id: String,
}

pub struct SessionService {
    repo: Arc<dyn SessionRepository>,
    clock: Arc<dyn Clock>,
    hasher: Arc<dyn SessionIdHasher>,
    max_sessions: u32,
}

impl SessionService {
    pub fn new(
        repo: Arc<dyn SessionRepository>,
        clock: Arc<dyn Clock>,
        hasher: Arc<dyn SessionIdHasher>,
        max_sessions: u32,
    ) -> Self {
        Self { repo, clock, hasher, max_sessions }
    }

    pub fn now(&self) -> OffsetDateTime {
        self.clock.now()
    }

    fn generate_id() -> String {
        let mut bytes = [0u8; 32]; // 256 bits
        rand::rng().fill(&mut bytes);
        base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(bytes)
    }

    /// Creates a session. Returns the raw id for the cookie and the stored session.
    pub async fn create(&self, input: NewSession) -> RepoResult<(String, Session)> {
        let now = self.clock.now();
        let raw_id = Self::generate_id();
        let session = Session {
            id_hash: self.hasher.hash(&raw_id),
            role: input.role,
            mode: input.role,
            email: input.email,
            client_mode: input.client_mode,
            device_id: input.device_id,
            created_at: now,
            last_activity_at: now,
            expires_at: expiry_for(input.client_mode, now),
        };
        self.repo.create(&session, self.max_sessions).await?;
        Ok((raw_id, session))
    }

    /// Validates the cookie value, applies the lifecycle rules and records activity.
    pub async fn authenticate(&self, raw_id: &str) -> Result<Session, AuthError> {
        let id_hash = self.hasher.hash(raw_id);
        let stored = self.repo.find(&id_hash).await?.ok_or(AuthError::Unauthorized)?;
        let now: OffsetDateTime = self.clock.now();
        match stored.evaluate(now) {
            SessionDecision::Expired => {
                self.repo.delete(&id_hash).await?;
                Err(AuthError::Unauthorized)
            }
            SessionDecision::Valid { renewal } => self
                .repo
                .touch(&id_hash, now, renewal)
                .await?
                .ok_or(AuthError::Unauthorized),
        }
    }

    /// Idempotent: unknown ids are ignored.
    pub async fn revoke(&self, raw_id: &str) -> RepoResult<()> {
        self.repo.delete(&self.hasher.hash(raw_id)).await
    }

    /// Switches the view mode. A chorister cannot become a conductor.
    pub async fn switch_mode(&self, session: &Session, mode: ViewMode) -> Result<Session, AuthError> {
        if session.role != Role::Conductor && mode == Role::Conductor {
            return Err(AuthError::Forbidden);
        }
        self.repo
            .set_mode(&session.id_hash, mode)
            .await?
            .ok_or(AuthError::Unauthorized)
    }
}
