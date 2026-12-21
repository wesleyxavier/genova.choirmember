//! In-memory ports: used by unit and functional tests (no MongoDB).

use std::collections::HashMap;
use std::sync::Mutex;

use async_trait::async_trait;
use time::OffsetDateTime;

use crate::application::error::{RepoResult, RepositoryError};
use crate::application::ports::{IdempotencyStore, RateLimitStore, SessionRepository};
use crate::domain::idempotency::{BeginOutcome, IdempotencyScope, StoredResponse, IDEMPOTENCY_TTL};
use crate::domain::rate_limit::RateLimitEntry;
use crate::domain::session::{Renewal, Session, ViewMode};

#[derive(Default)]
pub struct InMemorySessionRepository {
    sessions: Mutex<HashMap<String, Session>>,
    fail: Mutex<bool>,
}

impl InMemorySessionRepository {
    /// Makes every call fail, to simulate an unavailable database.
    pub fn set_failing(&self, failing: bool) {
        *self.fail.lock().unwrap() = failing;
    }

    pub fn all(&self) -> Vec<Session> {
        self.sessions.lock().unwrap().values().cloned().collect()
    }

    fn check(&self) -> RepoResult<()> {
        if *self.fail.lock().unwrap() {
            Err(RepositoryError::new("simulated database failure: connection refused at secret-host:27017"))
        } else {
            Ok(())
        }
    }
}

#[async_trait]
impl SessionRepository for InMemorySessionRepository {
    async fn create(&self, session: &Session, max_sessions: u32) -> RepoResult<()> {
        self.check()?;
        let mut map = self.sessions.lock().unwrap();
        map.retain(|_, s| !(s.email == session.email && s.device_id == session.device_id));
        loop {
            let mut owned: Vec<&Session> = map.values().filter(|s| s.email == session.email).collect();
            if (owned.len() as u32) < max_sessions {
                break;
            }
            owned.sort_by_key(|s| s.last_activity_at);
            let oldest = owned[0].id_hash.clone();
            map.remove(&oldest);
        }
        map.insert(session.id_hash.clone(), session.clone());
        Ok(())
    }

    async fn find(&self, id_hash: &str) -> RepoResult<Option<Session>> {
        self.check()?;
        Ok(self.sessions.lock().unwrap().get(id_hash).cloned())
    }

    async fn touch(&self, id_hash: &str, now: OffsetDateTime, renewal: Option<Renewal>) -> RepoResult<Option<Session>> {
        self.check()?;
        let mut map = self.sessions.lock().unwrap();
        let Some(session) = map.get_mut(id_hash) else { return Ok(None) };
        session.last_activity_at = now;
        if let Some(r) = renewal {
            if session.expires_at == r.from {
                session.expires_at = r.to;
            }
        }
        Ok(Some(session.clone()))
    }

    async fn set_mode(&self, id_hash: &str, mode: ViewMode) -> RepoResult<Option<Session>> {
        self.check()?;
        let mut map = self.sessions.lock().unwrap();
        Ok(map.get_mut(id_hash).map(|s| {
            s.mode = mode;
            s.clone()
        }))
    }

    async fn delete(&self, id_hash: &str) -> RepoResult<()> {
        self.check()?;
        self.sessions.lock().unwrap().remove(id_hash);
        Ok(())
    }

    async fn delete_expired(&self, now: OffsetDateTime) -> RepoResult<u64> {
        self.check()?;
        let mut map = self.sessions.lock().unwrap();
        let before = map.len();
        map.retain(|_, s| s.expires_at > now);
        Ok((before - map.len()) as u64)
    }
}

#[derive(Default)]
pub struct InMemoryRateLimitStore {
    entries: Mutex<HashMap<String, RateLimitEntry>>,
}

#[async_trait]
impl RateLimitStore for InMemoryRateLimitStore {
    async fn get(&self, key: &str) -> RepoResult<Option<RateLimitEntry>> {
        Ok(self.entries.lock().unwrap().get(key).cloned())
    }

    async fn record_failure(&self, key: &str, now: OffsetDateTime) -> RepoResult<RateLimitEntry> {
        let mut map = self.entries.lock().unwrap();
        let current = map.get(key).cloned().unwrap_or(RateLimitEntry { attempts: 0, blocked_until: None });
        let next = current.register_failure(now);
        map.insert(key.to_string(), next.clone());
        Ok(next)
    }

    async fn delete(&self, key: &str) -> RepoResult<()> {
        self.entries.lock().unwrap().remove(key);
        Ok(())
    }
}

struct IdempotencyRecord {
    body_hash: String,
    response: Option<StoredResponse>,
    expires_at: OffsetDateTime,
}

#[derive(Default)]
pub struct InMemoryIdempotencyStore {
    records: Mutex<HashMap<IdempotencyScope, IdempotencyRecord>>,
}

#[async_trait]
impl IdempotencyStore for InMemoryIdempotencyStore {
    async fn begin(&self, scope: &IdempotencyScope, body_hash: &str, now: OffsetDateTime) -> RepoResult<BeginOutcome> {
        let mut map = self.records.lock().unwrap();
        if let Some(existing) = map.get(scope) {
            if existing.expires_at > now {
                if existing.body_hash != body_hash {
                    return Ok(BeginOutcome::BodyMismatch);
                }
                return Ok(match &existing.response {
                    Some(response) => BeginOutcome::Replay(response.clone()),
                    None => BeginOutcome::InProgress,
                });
            }
        }
        map.insert(
            scope.clone(),
            IdempotencyRecord { body_hash: body_hash.to_string(), response: None, expires_at: now + IDEMPOTENCY_TTL },
        );
        Ok(BeginOutcome::Started)
    }

    async fn complete(&self, scope: &IdempotencyScope, response: &StoredResponse) -> RepoResult<()> {
        if let Some(record) = self.records.lock().unwrap().get_mut(scope) {
            record.response = Some(response.clone());
        }
        Ok(())
    }

    async fn release(&self, scope: &IdempotencyScope) -> RepoResult<()> {
        self.records.lock().unwrap().remove(scope);
        Ok(())
    }
}
