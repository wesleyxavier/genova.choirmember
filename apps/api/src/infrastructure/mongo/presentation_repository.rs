use async_trait::async_trait;
use mongodb::bson::{doc, Document};
use mongodb::{Collection, Database};

use super::catalog_support::{collect, to_set_document, PRESENTATIONS_COLLECTION};
use super::map_err;
use crate::application::catalog::ports::PresentationRepository;
use crate::application::error::RepoResult;
use crate::domain::catalog::presentation::Presentation;

pub struct MongoPresentationRepository {
    collection: Collection<Presentation>,
    raw: Collection<Document>,
}

impl MongoPresentationRepository {
    pub fn new(db: &Database) -> Self {
        Self {
            collection: db.collection(PRESENTATIONS_COLLECTION),
            raw: db.collection(PRESENTATIONS_COLLECTION),
        }
    }
}

#[async_trait]
impl PresentationRepository for MongoPresentationRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Presentation>> {
        let cursor = self
            .collection
            .find(doc! { "choirId": choir_id })
            .sort(doc! { "order": 1 })
            .await
            .map_err(map_err)?;
        Ok(collect(cursor).await?.into_iter().map(Presentation::normalized).collect())
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Presentation>> {
        Ok(self
            .collection
            .find_one(doc! { "id": id })
            .await
            .map_err(map_err)?
            .map(Presentation::normalized))
    }

    async fn save(&self, presentation: &Presentation) -> RepoResult<()> {
        self.raw
            .update_one(doc! { "id": &presentation.id }, doc! { "$set": to_set_document(presentation)? })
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
