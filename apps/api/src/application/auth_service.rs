use std::sync::Arc;

use super::credentials::{normalize_email, CredentialStore, Verification};
use super::error::RepositoryError;
use super::rate_limiter::RateLimiter;
use super::session_service::{NewSession, SessionService};
use crate::domain::session::{ClientMode, Session};

pub struct LoginInput {
    pub email: String,
    pub pin: String,
    pub client_mode: ClientMode,
    /// Already validated as UUID v4.
    pub device_id: String,
    pub ip: String,
}

#[derive(Debug)]
pub struct LoginSuccess {
    pub session_id: String,
    pub session: Session,
}

#[derive(Debug)]
pub enum LoginError {
    /// Email or PIN is empty.
    MissingFields,
    Blocked { retry_after_seconds: i64 },
    InvalidCredentials { remaining_attempts: u32 },
    /// The failure that triggered the block.
    NowBlocked { retry_after_seconds: i64 },
    Misconfigured,
    Repository(RepositoryError),
}

impl From<RepositoryError> for LoginError {
    fn from(value: RepositoryError) -> Self {
        LoginError::Repository(value)
    }
}

pub struct AuthService {
    credentials: CredentialStore,
    limiter: RateLimiter,
    sessions: Arc<SessionService>,
}

impl AuthService {
    pub fn new(credentials: CredentialStore, limiter: RateLimiter, sessions: Arc<SessionService>) -> Self {
        Self { credentials, limiter, sessions }
    }

    pub async fn login(&self, input: LoginInput) -> Result<LoginSuccess, LoginError> {
        let email = normalize_email(&input.email);
        if email.is_empty() || input.pin.is_empty() {
            return Err(LoginError::MissingFields);
        }

        let key = RateLimiter::key(&input.ip, &email);
        let status = self.limiter.check(&key).await?;
        if status.blocked {
            return Err(LoginError::Blocked { retry_after_seconds: status.retry_after_seconds });
        }

        match self.credentials.verify(&email, &input.pin) {
            Verification::Misconfigured => Err(LoginError::Misconfigured),
            Verification::Invalid => {
                let updated = self.limiter.record_failure(&key).await?;
                if updated.blocked {
                    Err(LoginError::NowBlocked { retry_after_seconds: updated.retry_after_seconds })
                } else {
                    Err(LoginError::InvalidCredentials { remaining_attempts: updated.remaining_attempts })
                }
            }
            Verification::Valid { role, email } => {
                self.limiter.reset(&key).await?;
                let (session_id, session) = self
                    .sessions
                    .create(NewSession { role, email, client_mode: input.client_mode, device_id: input.device_id })
                    .await?;
                Ok(LoginSuccess { session_id, session })
            }
        }
    }
}

