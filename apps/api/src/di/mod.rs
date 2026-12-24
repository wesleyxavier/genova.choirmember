//! Composition root: builds the services and the shared `AppState`.

pub mod data;
pub mod files;

use std::sync::Arc;

use mongodb::Database;

use crate::application::auth_service::AuthService;
use crate::application::clock::{Clock, SystemClock};
use crate::application::credentials::CredentialStore;
use crate::application::idempotency_service::IdempotencyService;
use crate::application::ports::{IdempotencyStore, RateLimitStore, SessionRepository};
use crate::application::rate_limiter::RateLimiter;
use crate::application::session_service::SessionService;
use crate::application::social_auth_service::SocialAuthService;
use crate::config::Config;
use crate::infrastructure::hmac_hasher::HmacSessionIdHasher;
use crate::infrastructure::mongo::{
    ensure_indexes, MongoIdempotencyStore, MongoRateLimitStore, MongoSessionRepository,
};

/// Implementations of the ports. Tests inject in-memory fakes here.
pub struct Ports {
    pub sessions: Arc<dyn SessionRepository>,
    pub rate_limits: Arc<dyn RateLimitStore>,
    pub idempotency: Arc<dyn IdempotencyStore>,
    pub clock: Arc<dyn Clock>,
}

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub sessions: Arc<SessionService>,
    pub auth: Arc<AuthService>,
    pub social_auth: Option<Arc<SocialAuthService>>,
    pub idempotency: Arc<IdempotencyService>,
}

impl AppState {
    pub fn new(config: Config, ports: Ports) -> Self {
        let hasher = Arc::new(HmacSessionIdHasher::new(&config.session_secret));
        let sessions = Arc::new(SessionService::new(
            ports.sessions,
            ports.clock.clone(),
            hasher,
            config.max_sessions_per_account,
        ));
        let limiter = RateLimiter::new(ports.rate_limits, ports.clock.clone());
        let auth = Arc::new(AuthService::new(
            CredentialStore::new(config.accounts.clone()),
            limiter,
            sessions.clone(),
        ));
        let idempotency = Arc::new(IdempotencyService::new(ports.idempotency, ports.clock));
        Self { config: Arc::new(config), sessions, auth, social_auth: None, idempotency }
    }

    pub fn with_social_auth(mut self, social_auth: Option<Arc<SocialAuthService>>) -> Self {
        self.social_auth = social_auth;
        self
    }

    /// Production wiring on top of a MongoDB database.
    pub async fn with_mongo(config: Config, db: &Database) -> Result<Self, crate::application::error::RepositoryError> {
        ensure_indexes(db).await?;
        let ports = Ports {
            sessions: Arc::new(MongoSessionRepository::new(db)),
            rate_limits: Arc::new(MongoRateLimitStore::new(db)),
            idempotency: Arc::new(MongoIdempotencyStore::new(db)),
            clock: Arc::new(SystemClock),
        };
        Ok(Self::new(config, ports))
    }
}
