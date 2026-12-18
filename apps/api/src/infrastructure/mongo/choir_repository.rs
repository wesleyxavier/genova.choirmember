use async_trait::async_trait;
use mongodb::bson::{doc, Document};
use mongodb::{Collection, Database};

use super::catalog_support::{to_set_document, CHOIRS_COLLECTION};
use super::map_err;
use crate::application::catalog::ports::ChoirRepository;
use crate::application::error::RepoResult;
use crate::domain::catalog::choir::Choir;

pub struct MongoChoirRepository {
    collection: Collection<Choir>,
    raw: Collection<Document>,
}

impl MongoChoirRepository {
    pub fn new(db: &Database) -> Self {
        Self { collection: db.collection(CHOIRS_COLLECTION), raw: db.collection(CHOIRS_COLLECTION) }
    }
}

#[async_trait]
impl ChoirRepository for MongoChoirRepository {
    /// Same lookup as the legacy app: `id` or `choirId`.
    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Choir>> {
        self.collection
            .find_one(doc! { "$or": [{ "id": id }, { "choirId": id }] })
            .await
            .map_err(map_err)
    }

    async fn save(&self, choir: &Choir) -> RepoResult<()> {
        let mut set = to_set_document(choir)?;
        set.insert("choirId", choir.id.clone());
        self.raw
            .update_one(doc! { "id": &choir.id }, doc! { "$set": set })
            .upsert(true)
            .await
            .map_err(map_err)?;
        Ok(())
    }
}
