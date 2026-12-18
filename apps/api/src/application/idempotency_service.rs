use std::sync::Arc;

use sha2::{Digest, Sha256};

use super::clock::Clock;
use super::error::RepoResult;
use super::ports::IdempotencyStore;
use crate::domain::idempotency::{BeginOutcome, IdempotencyScope, StoredResponse};

pub struct IdempotencyService {
    store: Arc<dyn IdempotencyStore>,
    clock: Arc<dyn Clock>,
}

impl IdempotencyService {
    pub fn new(store: Arc<dyn IdempotencyStore>, clock: Arc<dyn Clock>) -> Self {
        Self { store, clock }
    }

    pub fn hash_body(body: &[u8]) -> String {
        hex::encode(Sha256::digest(body))
    }

    pub async fn begin(&self, scope: &IdempotencyScope, body: &[u8]) -> RepoResult<BeginOutcome> {
        self.store
            .begin(scope, &Self::hash_body(body), self.clock.now())
            .await
    }

    pub async fn complete(&self, scope: &IdempotencyScope, response: &StoredResponse) -> RepoResult<()> {
        self.store.complete(scope, response).await
    }

    pub async fn release(&self, scope: &IdempotencyScope) -> RepoResult<()> {
        self.store.release(scope).await
    }
}
