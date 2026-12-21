use async_trait::async_trait;
use mongodb::bson::{doc, DateTime as BsonDateTime};
use mongodb::options::{FindOneAndUpdateOptions, IndexOptions, ReturnDocument};
use mongodb::{Collection, Database, IndexModel};
use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use super::{from_bson, is_duplicate_key, map_err, to_bson, SESSIONS_COLLECTION};
use crate::application::error::{RepoResult, RepositoryError};
use crate::application::ports::SessionRepository;
use crate::domain::session::{ClientMode, Renewal, Role, Session, ViewMode};

#[derive(Debug, Serialize, Deserialize)]
struct SessionDocument {
    /// HMAC-SHA256 of the session id. The raw id is never stored.
    #[serde(rename = "_id")]
    id_hash: String,
    role: String,
    mode: String,
    email: String,
    client_mode: String,
    device_id: String,
    created_at: BsonDateTime,
    last_activity_at: BsonDateTime,
    expires_at: BsonDateTime,
}

impl From<&Session> for SessionDocument {
    fn from(s: &Session) -> Self {
        Self {
            id_hash: s.id_hash.clone(),
            role: s.role.as_str().into(),
            mode: s.mode.as_str().into(),
            email: s.email.clone(),
            client_mode: s.client_mode.as_str().into(),
            device_id: s.device_id.clone(),
            created_at: to_bson(s.created_at),
            last_activity_at: to_bson(s.last_activity_at),
            expires_at: to_bson(s.expires_at),
        }
    }
}

impl TryFrom<SessionDocument> for Session {
    type Error = RepositoryError;

    fn try_from(d: SessionDocument) -> Result<Self, Self::Error> {
        let bad = || RepositoryError::new("invalid session document");
        Ok(Session {
            id_hash: d.id_hash,
            role: Role::parse(&d.role).ok_or_else(bad)?,
            mode: Role::parse(&d.mode).ok_or_else(bad)?,
            email: d.email,
            client_mode: ClientMode::parse(&d.client_mode).ok_or_else(bad)?,
            device_id: d.device_id,
            created_at: from_bson(d.created_at),
            last_activity_at: from_bson(d.last_activity_at),
            expires_at: from_bson(d.expires_at),
        })
    }
}

pub async fn ensure_indexes(db: &Database) -> RepoResult<()> {
    let col: Collection<SessionDocument> = db.collection(SESSIONS_COLLECTION);
    let unique = IndexModel::builder()
        .keys(doc! { "email": 1, "device_id": 1 })
        .options(IndexOptions::builder().unique(true).name("email_device_id_unique".to_string()).build())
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

pub struct MongoSessionRepository {
    col: Collection<SessionDocument>,
}

impl MongoSessionRepository {
    pub fn new(db: &Database) -> Self {
        Self { col: db.collection(SESSIONS_COLLECTION) }
    }

    async fn replace_device_session(&self, session: &Session, max_sessions: u32) -> Result<(), mongodb::error::Error> {
        self.col
            .delete_many(doc! { "email": &session.email, "device_id": &session.device_id })
            .await?;
        // Revoke the least recently active sessions until there is room.
        loop {
            let count = self.col.count_documents(doc! { "email": &session.email }).await?;
            if count < max_sessions as u64 {
                break;
            }
            let oldest = self
                .col
                .find_one(doc! { "email": &session.email })
                .sort(doc! { "last_activity_at": 1 })
                .await?;
            match oldest {
                Some(doc) => {
                    self.col.delete_one(doc! { "_id": doc.id_hash }).await?;
                }
                None => break,
            }
        }
        self.col.insert_one(SessionDocument::from(session)).await?;
        Ok(())
    }
}

#[async_trait]
impl SessionRepository for MongoSessionRepository {
    async fn create(&self, session: &Session, max_sessions: u32) -> RepoResult<()> {
        match self.replace_device_session(session, max_sessions).await {
            Ok(()) => Ok(()),
            // Two logins raced on the same device: retry once, the last one wins.
            Err(e) if is_duplicate_key(&e) => self
                .replace_device_session(session, max_sessions)
                .await
                .map_err(map_err),
            Err(e) => Err(map_err(e)),
        }
    }

    async fn find(&self, id_hash: &str) -> RepoResult<Option<Session>> {
        self.col
            .find_one(doc! { "_id": id_hash })
            .await
            .map_err(map_err)?
            .map(Session::try_from)
            .transpose()
    }

    async fn touch(&self, id_hash: &str, now: OffsetDateTime, renewal: Option<Renewal>) -> RepoResult<Option<Session>> {
        let options = FindOneAndUpdateOptions::builder().return_document(ReturnDocument::After).build();
        if let Some(r) = renewal {
            // Atomic: only the caller that still sees `from` moves `expires_at`.
            let won = self
                .col
                .find_one_and_update(
                    doc! { "_id": id_hash, "expires_at": to_bson(r.from) },
                    doc! { "$set": { "last_activity_at": to_bson(now), "expires_at": to_bson(r.to) } },
                )
                .with_options(options.clone())
                .await
                .map_err(map_err)?;
            if let Some(document) = won {
                return Session::try_from(document).map(Some);
            }
        }
        self.col
            .find_one_and_update(doc! { "_id": id_hash }, doc! { "$set": { "last_activity_at": to_bson(now) } })
            .with_options(options)
            .await
            .map_err(map_err)?
            .map(Session::try_from)
            .transpose()
    }

    async fn set_mode(&self, id_hash: &str, mode: ViewMode) -> RepoResult<Option<Session>> {
        let options = FindOneAndUpdateOptions::builder().return_document(ReturnDocument::After).build();
        self.col
            .find_one_and_update(doc! { "_id": id_hash }, doc! { "$set": { "mode": mode.as_str() } })
            .with_options(options)
            .await
            .map_err(map_err)?
            .map(Session::try_from)
            .transpose()
    }

    async fn delete(&self, id_hash: &str) -> RepoResult<()> {
        self.col.delete_one(doc! { "_id": id_hash }).await.map_err(map_err)?;
        Ok(())
    }

    async fn delete_expired(&self, now: OffsetDateTime) -> RepoResult<u64> {
        let result = self
            .col
            .delete_many(doc! { "expires_at": { "$lte": to_bson(now) } })
            .await
            .map_err(map_err)?;
        Ok(result.deleted_count)
    }
}
