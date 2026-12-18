//! Helpers shared by the catalog repositories and the catalog indexes.

use mongodb::bson::{doc, Document};
use mongodb::options::IndexOptions;
use mongodb::{Cursor, Database, IndexModel};
use serde::de::DeserializeOwned;
use serde::Serialize;

use super::map_err;
use crate::application::error::{RepoResult, RepositoryError};

pub const CHOIRS_COLLECTION: &str = "choirs";
pub const SONGS_COLLECTION: &str = "songs";
pub const PRESENTATIONS_COLLECTION: &str = "presentations";
pub const NOTICES_COLLECTION: &str = "notices";

/// Reads the whole cursor.
pub(crate) async fn collect<T>(mut cursor: Cursor<T>) -> RepoResult<Vec<T>>
where
    T: DeserializeOwned + Unpin + Send + Sync,
{
    let mut items = Vec::new();
    while cursor.advance().await.map_err(map_err)? {
        items.push(cursor.deserialize_current().map_err(map_err)?);
    }
    Ok(items)
}

/// Serializes a domain value into the document used by `$set`.
pub(crate) fn to_set_document<T: Serialize>(value: &T) -> RepoResult<Document> {
    mongodb::bson::to_document(value).map_err(|e| RepositoryError::new(e.to_string()))
}

/// Same indexes as the legacy app (default names, so they already exist in a
/// migrated database), plus a plain `id` index: every lookup is by `id`.
pub async fn ensure_indexes(db: &Database) -> RepoResult<()> {
    let plain = |keys: Document| {
        IndexModel::builder()
            .keys(keys)
            .options(IndexOptions::builder().build())
            .build()
    };
    for name in [CHOIRS_COLLECTION, PRESENTATIONS_COLLECTION, NOTICES_COLLECTION] {
        db.collection::<Document>(name)
            .create_indexes([plain(doc! { "choirId": 1 }), plain(doc! { "id": 1 })])
            .await
            .map_err(map_err)?;
    }
    db.collection::<Document>(SONGS_COLLECTION)
        .create_indexes([
            plain(doc! { "choirId": 1 }),
            plain(doc! { "id": 1 }),
            plain(doc! { "choirId": 1, "titleNorm": 1 }),
            plain(doc! { "choirId": 1, "status": 1 }),
            plain(doc! { "deleteAt": 1 }),
        ])
        .await
        .map_err(map_err)?;
    Ok(())
}
