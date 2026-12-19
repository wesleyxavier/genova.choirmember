use async_trait::async_trait;
use mongodb::bson::{doc, DateTime as BsonDateTime};
use mongodb::options::{FindOneAndUpdateOptions, IndexOptions, ReturnDocument};
use mongodb::{Collection, Database, IndexModel};
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use super::{from_bson, map_err, to_bson, RATE_LIMITS_COLLECTION};
use crate::application::error::RepoResult;
use crate::application::ports::RateLimitStore;
use crate::domain::rate_limit::{RateLimitEntry, ATTEMPT_WINDOW, BLOCK_DURATION, MAX_FAILED_ATTEMPTS};

#[derive(Debug, Serialize, Deserialize)]
struct RateLimitDocument {
    /// SHA-256 of `(ip, email)`.
    #[serde(rename = "_id")]
    key: String,
    attempts: i64,
    blocked_until: Option<BsonDateTime>,
    updated_at: BsonDateTime,
    expires_at: BsonDateTime,
}

impl From<RateLimitDocument> for RateLimitEntry {
    fn from(d: RateLimitDocument) -> Self {
        RateLimitEntry {
            attempts: d.attempts.max(0) as u32,
            blocked_until: d.blocked_until.map(from_bson),
        }
    }
}

pub async fn ensure_indexes(db: &Database) -> RepoResult<()> {
    let col: Collection<RateLimitDocument> = db.collection(RATE_LIMITS_COLLECTION);
    let ttl = IndexModel::builder()
        .keys(doc! { "expires_at": 1 })
        .options(
            IndexOptions::builder()
                .expire_after(std::time::Duration::from_secs(0))
                .name("expires_at_ttl".to_string())
                .build(),
        )
        .build();
    col.create_index(ttl).await.map_err(map_err)?;
    Ok(())
}

pub struct MongoRateLimitStore {
    col: Collection<RateLimitDocument>,
}

impl MongoRateLimitStore {
    pub fn new(db: &Database) -> Self {
        Self { col: db.collection(RATE_LIMITS_COLLECTION) }
    }
}

#[async_trait]
impl RateLimitStore for MongoRateLimitStore {
    async fn get(&self, key: &str) -> RepoResult<Option<RateLimitEntry>> {
        Ok(self.col.find_one(doc! { "_id": key }).await.map_err(map_err)?.map(Into::into))
    }

    async fn record_failure(&self, key: &str, now: OffsetDateTime) -> RepoResult<RateLimitEntry> {
        // Atomic counter: concurrent failures never lose a count.
        let options = FindOneAndUpdateOptions::builder()
            .upsert(true)
            .return_document(ReturnDocument::After)
            .build();
        let updated = self
            .col
            .find_one_and_update(
                doc! { "_id": key },
                doc! {
                    "$inc": { "attempts": 1_i64 },
                    "$set": { "updated_at": to_bson(now), "expires_at": to_bson(now + ATTEMPT_WINDOW) },
                },
            )
            .with_options(options)
            .await
            .map_err(map_err)?
            .ok_or_else(|| crate::application::error::RepositoryError::new("upsert returned no document"))?;

        let mut entry: RateLimitEntry = updated.into();
        let block_missing = entry.blocked_until.map(|until| until <= now).unwrap_or(true);
        if entry.attempts >= MAX_FAILED_ATTEMPTS && block_missing {
            let until = now + BLOCK_DURATION;
            self.col
                .update_one(doc! { "_id": key }, doc! { "$set": { "blocked_until": to_bson(until) } })
                .await
                .map_err(map_err)?;
            entry.blocked_until = Some(until);
        }
        Ok(entry)
    }

    async fn delete(&self, key: &str) -> RepoResult<()> {
        self.col.delete_one(doc! { "_id": key }).await.map_err(map_err)?;
        Ok(())
    }
}
