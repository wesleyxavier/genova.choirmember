use async_trait::async_trait;
use mongodb::bson::{doc, Bson, Document};
use mongodb::{Collection, Database};

use super::catalog_support::{collect, to_set_document, SONGS_COLLECTION};
use super::map_err;
use crate::application::catalog::ports::SongRepository;
use crate::application::error::RepoResult;
use crate::domain::catalog::song::Song;

pub struct MongoSongRepository {
    collection: Collection<Song>,
    raw: Collection<Document>,
}

impl MongoSongRepository {
    pub fn new(db: &Database) -> Self {
        Self { collection: db.collection(SONGS_COLLECTION), raw: db.collection(SONGS_COLLECTION) }
    }

    async fn upsert(&self, id: &str, set: Document) -> RepoResult<()> {
        self.raw
            .update_one(doc! { "id": id }, doc! { "$set": set })
            .upsert(true)
            .await
            .map_err(map_err)?;
        Ok(())
    }
}

/// `deleteAt` is null or missing (legacy documents may not have the field).
fn not_trashed() -> Bson {
    Bson::Array(vec![
        Bson::Document(doc! { "deleteAt": Bson::Null }),
        Bson::Document(doc! { "deleteAt": { "$exists": false } }),
    ])
}

#[async_trait]
impl SongRepository for MongoSongRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Song>> {
        let cursor = self
            .collection
            .find(doc! { "choirId": choir_id })
            .sort(doc! { "createdAt": -1 })
            .await
            .map_err(map_err)?;
        collect(cursor).await
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Song>> {
        self.collection.find_one(doc! { "id": id }).await.map_err(map_err)
    }

    async fn find_by_ids(&self, ids: &[String]) -> RepoResult<Vec<Song>> {
        if ids.is_empty() {
            return Ok(Vec::new());
        }
        let cursor = self
            .collection
            .find(doc! { "id": { "$in": ids } })
            .await
            .map_err(map_err)?;
        collect(cursor).await
    }

    async fn title_taken(&self, choir_id: &str, title_norm: &str, except_id: &str) -> RepoResult<bool> {
        let duplicate = self
            .raw
            .find_one(doc! {
                "choirId": choir_id,
                "titleNorm": title_norm,
                "id": { "$ne": except_id },
                "$or": not_trashed(),
            })
            .await
            .map_err(map_err)?;
        Ok(duplicate.is_some())
    }

    async fn save(&self, song: &Song) -> RepoResult<()> {
        self.upsert(&song.id, to_set_document(song)?).await
    }

    async fn save_metadata(&self, song: &Song) -> RepoResult<()> {
        let mut set = to_set_document(song)?;
        set.remove("files");
        self.upsert(&song.id, set).await
    }

    async fn mark_deleted(&self, id: &str, delete_at: &str, updated_at: &str) -> RepoResult<bool> {
        let result = self
            .raw
            .update_one(doc! { "id": id }, doc! { "$set": { "deleteAt": delete_at, "updatedAt": updated_at } })
            .await
            .map_err(map_err)?;
        Ok(result.matched_count > 0)
    }

    async fn clear_deleted(&self, id: &str, updated_at: &str) -> RepoResult<bool> {
        let result = self
            .raw
            .update_one(
                doc! { "id": id },
                doc! { "$unset": { "deleteAt": "" }, "$set": { "updatedAt": updated_at } },
            )
            .await
            .map_err(map_err)?;
        Ok(result.matched_count > 0)
    }

    async fn delete_permanently(&self, id: &str) -> RepoResult<()> {
        self.raw.delete_one(doc! { "id": id }).await.map_err(map_err)?;
        Ok(())
    }

    async fn list_expired_trash(&self, choir_id: Option<&str>, now_iso: &str) -> RepoResult<Vec<Song>> {
        let mut filter = doc! { "deleteAt": { "$ne": Bson::Null, "$lte": now_iso } };
        if let Some(choir_id) = choir_id {
            filter.insert("choirId", choir_id);
        }
        let cursor = self.collection.find(filter).await.map_err(map_err)?;
        collect(cursor).await
    }

    async fn voices_in_use(&self, choir_id: &str, voice_ids: &[String]) -> RepoResult<bool> {
        let found = self
            .raw
            .find_one(doc! {
                "choirId": choir_id,
                "$or": [
                    { "files.voiceId": { "$in": voice_ids } },
                    { "assets.voiceId": { "$in": voice_ids } },
                ],
            })
            .await
            .map_err(map_err)?;
        Ok(found.is_some())
    }
}
