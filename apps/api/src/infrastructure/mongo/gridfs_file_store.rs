//! `FileStore` on MongoDB GridFS (default bucket `fs`, same as the legacy Node code).
//!
//! The `mongodb` 3.11 crate has no byte range on `open_download_stream`. A
//! range is served by reading only the `fs.chunks` documents that overlap it
//! (`files_id` + `n`, GridFS spec) and cutting the first and last chunk. The
//! whole file is never loaded in memory.

use async_trait::async_trait;
use bytes::Bytes;
use futures_util::io::{AsyncReadExt, AsyncWriteExt};
use futures_util::{stream, StreamExt};
use mongodb::bson::oid::ObjectId;
use mongodb::bson::{doc, Bson, Document};
use mongodb::gridfs::GridFsBucket;
use mongodb::{Collection, Database};

use super::map_err;
use crate::application::error::{RepoResult, RepositoryError};
use crate::application::file_store::{ByteStream, FileMeta, FileStore, StoredFile};
use crate::domain::files::{is_valid_storage_key, ByteRange, DEFAULT_MIME_TYPE};

const FILES_COLLECTION: &str = "fs.files";
const CHUNKS_COLLECTION: &str = "fs.chunks";
const READ_BUFFER: usize = 64 * 1024;

pub struct GridFsFileStore {
    bucket: GridFsBucket,
    files: Collection<Document>,
    chunks: Collection<Document>,
}

struct FileInfo {
    meta: FileMeta,
    chunk_size: u64,
}

fn number(value: Option<&Bson>) -> Option<u64> {
    match value? {
        Bson::Int32(v) => u64::try_from(*v).ok(),
        Bson::Int64(v) => u64::try_from(*v).ok(),
        Bson::Double(v) if *v >= 0.0 => Some(*v as u64),
        _ => None,
    }
}

fn parse_key(key: &str) -> Option<ObjectId> {
    if !is_valid_storage_key(key) {
        return None;
    }
    ObjectId::parse_str(key).ok()
}

impl GridFsFileStore {
    pub fn new(db: &Database) -> Self {
        Self {
            bucket: db.gridfs_bucket(None),
            files: db.collection(FILES_COLLECTION),
            chunks: db.collection(CHUNKS_COLLECTION),
        }
    }

    async fn info(&self, id: ObjectId) -> RepoResult<Option<FileInfo>> {
        let Some(document) = self.files.find_one(doc! { "_id": id }).await.map_err(map_err)? else {
            return Ok(None);
        };
        let size = number(document.get("length")).unwrap_or(0);
        let chunk_size = number(document.get("chunkSize")).filter(|c| *c > 0).unwrap_or(255 * 1024);
        let mime_type = document
            .get_document("metadata")
            .ok()
            .and_then(|m| m.get_str("mimeType").ok())
            .unwrap_or(DEFAULT_MIME_TYPE)
            .to_string();
        let file_name = document.get_str("filename").unwrap_or("").to_string();
        Ok(Some(FileInfo { meta: FileMeta { file_name, mime_type, size }, chunk_size }))
    }
}

#[async_trait]
impl FileStore for GridFsFileStore {
    async fn put(&self, file_name: &str, mime_type: &str, content: Bytes) -> RepoResult<StoredFile> {
        let mut upload = self
            .bucket
            .open_upload_stream(file_name)
            .metadata(doc! { "mimeType": mime_type })
            .await
            .map_err(map_err)?;
        let id = upload.id().clone();
        let written = async {
            upload.write_all(&content).await?;
            upload.close().await
        }
        .await;
        if let Err(error) = written {
            // Remove the chunks written before the failure.
            let _ = upload.abort().await;
            return Err(RepositoryError::new(error.to_string()));
        }
        let key = match id {
            Bson::ObjectId(oid) => oid.to_hex(),
            other => other.to_string(),
        };
        Ok(StoredFile { key, size: content.len() as u64 })
    }

    async fn stat(&self, key: &str) -> RepoResult<Option<FileMeta>> {
        let Some(id) = parse_key(key) else { return Ok(None) };
        Ok(self.info(id).await?.map(|info| info.meta))
    }

    async fn read(&self, key: &str, range: Option<ByteRange>) -> RepoResult<Option<ByteStream>> {
        let Some(id) = parse_key(key) else { return Ok(None) };
        let Some(info) = self.info(id).await? else { return Ok(None) };
        if info.meta.size == 0 {
            return Ok(Some(Box::pin(stream::empty())));
        }

        let Some(range) = range else {
            let download = self.bucket.open_download_stream(Bson::ObjectId(id)).await.map_err(map_err)?;
            let body = stream::unfold(download, |mut download| async move {
                let mut buffer = vec![0u8; READ_BUFFER];
                match download.read(&mut buffer).await {
                    Ok(0) => None,
                    Ok(read) => {
                        buffer.truncate(read);
                        Some((Ok(Bytes::from(buffer)), download))
                    }
                    Err(error) => Some((Err(RepositoryError::new(error.to_string())), download)),
                }
            });
            return Ok(Some(Box::pin(body)));
        };

        let chunk_size = info.chunk_size;
        let first = range.start / chunk_size;
        let last = range.end / chunk_size;
        let cursor = self
            .chunks
            .find(doc! { "files_id": id, "n": { "$gte": first as i64, "$lte": last as i64 } })
            .sort(doc! { "n": 1 })
            .await
            .map_err(map_err)?;
        let body = cursor.filter_map(move |item| async move {
            let document = match item {
                Ok(document) => document,
                Err(error) => return Some(Err(map_err(error))),
            };
            let n = number(document.get("n"))?;
            let Ok(data) = document.get_binary_generic("data") else {
                return Some(Err(RepositoryError::new("GridFS chunk without binary data")));
            };
            let chunk_start = n * chunk_size;
            let from = range.start.saturating_sub(chunk_start).min(data.len() as u64) as usize;
            let to = (range.end + 1).saturating_sub(chunk_start).min(data.len() as u64) as usize;
            (from < to).then(|| Ok(Bytes::copy_from_slice(&data[from..to])))
        });
        Ok(Some(Box::pin(body)))
    }

    async fn delete(&self, key: &str) -> RepoResult<()> {
        // Keys of older records (Drive, Dropbox, disk paths) never exist here.
        let Some(id) = parse_key(key) else { return Ok(()) };
        // Chunks first: a failure in between leaves the fs.files entry for a retry.
        self.chunks.delete_many(doc! { "files_id": id }).await.map_err(map_err)?;
        self.files.delete_one(doc! { "_id": id }).await.map_err(map_err)?;
        Ok(())
    }
}
