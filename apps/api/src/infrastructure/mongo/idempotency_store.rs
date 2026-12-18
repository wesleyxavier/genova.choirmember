use async_trait::async_trait;
use mongodb::bson::{doc, spec::BinarySubtype, Binary, DateTime as BsonDateTime};
use mongodb::options::IndexOptions;
use mongodb::{Collection, Database, IndexModel};
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use super::{from_bson, is_duplicate_key, map_err, to_bson, IDEMPOTENCY_COLLECTION};
use crate::application::error::RepoResult;
use crate::application::ports::IdempotencyStore;
use crate::domain::idempotency::{BeginOutcome, IdempotencyScope, StoredResponse, IDEMPOTENCY_TTL};

const STATE_IN_PROGRESS: &str = "in_progress";
const STATE_DONE: &str = "done";

#[derive(Debug, Serialize, Deserialize)]
struct StoredResponseDocument {
    status: i32,
    content_type: Option<String>,
    body: Binary,
}

#[derive(Debug, Serialize, Deserialize)]
struct IdempotencyDocument {
    user_id: String,
    route: String,
    key: String,
    body_hash: String,
    state: String,
    response: Option<StoredResponseDocument>,
    created_at: BsonDateTime,
    expires_at: BsonDateTime,
}

pub async fn ensure_indexes(db: &Database) -> RepoResult<()> {
    let col: Collection<IdempotencyDocument> = db.collection(IDEMPOTENCY_COLLECTION);
    let unique = IndexModel::builder()
        .keys(doc! { "user_id": 1, "route": 1, "key": 1 })
        .options(IndexOptions::builder().unique(true).name("user_route_key_unique".to_string()).build())
        .build();
    let ttl = IndexModel::builder()
        .keys(doc! { "expires_at": 1 })
        .options(
            IndexOptions::builder()
                .expire_after(std::time::Duration::from_secs(0))
                .name("expires_at_ttl".to_string())
                .build(),
        )
        .build();
    col.create_indexes([unique, ttl]).await.map_err(map_err)?;
    Ok(())
}

pub struct MongoIdempotencyStore {
    col: Collection<IdempotencyDocument>,
}

impl MongoIdempotencyStore {
    pub fn new(db: &Database) -> Self {
        Self { col: db.collection(IDEMPOTENCY_COLLECTION) }
    }
}

fn scope_filter(scope: &IdempotencyScope) -> mongodb::bson::Document {
    doc! { "user_id": &scope.user_id, "route": &scope.route, "key": &scope.key }
}

#[async_trait]
impl IdempotencyStore for MongoIdempotencyStore {
    async fn begin(&self, scope: &IdempotencyScope, body_hash: &str, now: OffsetDateTime) -> RepoResult<BeginOutcome> {
        // The unique index guarantees a single winner per (user, route, key).
        for _ in 0..3 {
            let document = IdempotencyDocument {
                user_id: scope.user_id.clone(),
                route: scope.route.clone(),
                key: scope.key.clone(),
                body_hash: body_hash.to_string(),
                state: STATE_IN_PROGRESS.into(),
                response: None,
                created_at: to_bson(now),
                expires_at: to_bson(now + IDEMPOTENCY_TTL),
            };
            match self.col.insert_one(document).await {
                Ok(_) => return Ok(BeginOutcome::Started),
                Err(e) if is_duplicate_key(&e) => {}
                Err(e) => return Err(map_err(e)),
            }

            let Some(existing) = self.col.find_one(scope_filter(scope)).await.map_err(map_err)? else {
                continue; // released in between: try to claim again
            };
            if from_bson(existing.expires_at) <= now {
                // Expired but not yet removed by the TTL monitor.
                let mut filter = scope_filter(scope);
                filter.insert("expires_at", doc! { "$lte": to_bson(now) });
                self.col.delete_one(filter).await.map_err(map_err)?;
                continue;
            }
            if existing.body_hash != body_hash {
                return Ok(BeginOutcome::BodyMismatch);
            }
            return Ok(match (existing.state.as_str(), existing.response) {
                (STATE_DONE, Some(r)) => BeginOutcome::Replay(StoredResponse {
                    status: r.status as u16,
                    content_type: r.content_type,
                    body: r.body.bytes,
                }),
                _ => BeginOutcome::InProgress,
            });
        }
        Ok(BeginOutcome::InProgress)
    }

    async fn complete(&self, scope: &IdempotencyScope, response: &StoredResponse) -> RepoResult<()> {
        let stored = StoredResponseDocument {
            status: response.status as i32,
            content_type: response.content_type.clone(),
            body: Binary { subtype: BinarySubtype::Generic, bytes: response.body.clone() },
        };
        let stored = mongodb::bson::to_bson(&stored).map_err(|e| crate::application::error::RepositoryError::new(e.to_string()))?;
        self.col
            .update_one(scope_filter(scope), doc! { "$set": { "state": STATE_DONE, "response": stored } })
            .await
            .map_err(map_err)?;
        Ok(())
    }

    async fn release(&self, scope: &IdempotencyScope) -> RepoResult<()> {
        let mut filter = scope_filter(scope);
        filter.insert("state", STATE_IN_PROGRESS);
        self.col.delete_one(filter).await.map_err(map_err)?;
        Ok(())
    }
}
