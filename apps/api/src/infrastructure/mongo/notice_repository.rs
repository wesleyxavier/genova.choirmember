use async_trait::async_trait;
use mongodb::bson::{doc, Document};
use mongodb::{Collection, Database};

use super::catalog_support::{collect, to_set_document, NOTICES_COLLECTION};
use super::map_err;
use crate::application::catalog::ports::NoticeRepository;
use crate::application::error::RepoResult;
use crate::domain::catalog::notice::Notice;

pub struct MongoNoticeRepository {
    collection: Collection<Notice>,
    raw: Collection<Document>,
}

impl MongoNoticeRepository {
    pub fn new(db: &Database) -> Self {
        Self { collection: db.collection(NOTICES_COLLECTION), raw: db.collection(NOTICES_COLLECTION) }
    }
}

#[async_trait]
impl NoticeRepository for MongoNoticeRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Notice>> {
        let cursor = self
            .collection
            .find(doc! { "choirId": choir_id })
            .sort(doc! { "createdAt": -1 })
            .await
            .map_err(map_err)?;
        collect(cursor).await
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Notice>> {
        self.collection.find_one(doc! { "id": id }).await.map_err(map_err)
    }

    async fn save(&self, notice: &Notice) -> RepoResult<()> {
        self.raw
            .update_one(doc! { "id": &notice.id }, doc! { "$set": to_set_document(notice)? })
            .upsert(true)
            .await
            .map_err(map_err)?;
        Ok(())
    }

    async fn delete(&self, id: &str) -> RepoResult<bool> {
        let result = self.raw.delete_one(doc! { "id": id }).await.map_err(map_err)?;
        Ok(result.deleted_count > 0)
    }
}
