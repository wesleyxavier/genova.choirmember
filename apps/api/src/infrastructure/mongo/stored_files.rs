//! Delete and usage on the GridFS bucket (`fs.files` and `fs.chunks`).
//! Reads and uploads belong to the file routes, not to this adapter.

use async_trait::async_trait;
use mongodb::bson::oid::ObjectId;
use mongodb::bson::{doc, Bson, Document};
use mongodb::{Collection, Database};

use super::map_err;
use crate::application::catalog::ports::StoredFiles;
use crate::application::error::RepoResult;

pub const GRIDFS_FILES_COLLECTION: &str = "fs.files";
pub const GRIDFS_CHUNKS_COLLECTION: &str = "fs.chunks";

pub struct MongoStoredFiles {
    files: Collection<Document>,
    chunks: Collection<Document>,
}

impl MongoStoredFiles {
    pub fn new(db: &Database) -> Self {
        Self { files: db.collection(GRIDFS_FILES_COLLECTION), chunks: db.collection(GRIDFS_CHUNKS_COLLECTION) }
    }
}

/// GridFS key: the `ObjectId` in lowercase hex (24 characters). Old keys from
/// Drive, Dropbox or disk never match and are ignored.
pub fn parse_key(key: &str) -> Option<ObjectId> {
    let valid = key.len() == 24 && key.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b));
    if valid {
        ObjectId::parse_str(key).ok()
    } else {
        None
    }
}

fn as_u64(value: &Bson) -> u64 {
    match value {
        Bson::Int32(v) => (*v).max(0) as u64,
        Bson::Int64(v) => (*v).max(0) as u64,
        Bson::Double(v) if *v > 0.0 => *v as u64,
        _ => 0,
    }
}

#[async_trait]
impl StoredFiles for MongoStoredFiles {
    async fn delete(&self, key: &str) -> RepoResult<()> {
        let Some(id) = parse_key(key) else { return Ok(()) };
        self.chunks.delete_many(doc! { "files_id": id }).await.map_err(map_err)?;
        self.files.delete_one(doc! { "_id": id }).await.map_err(map_err)?;
        Ok(())
    }

    async fn total_bytes(&self) -> RepoResult<u64> {
        let mut cursor = self
            .files
            .aggregate([doc! { "$group": { "_id": Bson::Null, "total": { "$sum": "$length" } } }])
            .await
            .map_err(map_err)?;
        if cursor.advance().await.map_err(map_err)? {
            let group = cursor.deserialize_current().map_err(map_err)?;
            return Ok(group.get("total").map(as_u64).unwrap_or(0));
        }
        Ok(0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_lowercase_hex_object_ids_are_keys() {
        assert!(parse_key("0123456789abcdef01234567").is_some());
        assert!(parse_key("0123456789ABCDEF01234567").is_none());
        assert!(parse_key("0123456789abcdef0123456").is_none());
        assert!(parse_key("0123456789abcdef0123456g").is_none());
        assert!(parse_key("drive-file-id").is_none());
        assert!(parse_key("").is_none());
    }
}
