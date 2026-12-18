//! Ports for binary storage and for the song documents that reference files.
//! Implementations may use GridFS, an object bucket, a SQLite `BLOB` or a
//! PostgreSQL `bytea` column.

use std::pin::Pin;

use async_trait::async_trait;
use bytes::Bytes;
use futures_util::Stream;
use serde_json::Value;

use super::error::{RepoResult, RepositoryError};
use crate::domain::files::{ByteRange, PresentationAccessView, ReplaceMode, SongAccessView};

pub type ByteStream = Pin<Box<dyn Stream<Item = Result<Bytes, RepositoryError>> + Send>>;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileMeta {
    pub file_name: String,
    pub mime_type: String,
    pub size: u64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredFile {
    pub key: String,
    pub size: u64,
}

#[async_trait]
pub trait FileStore: Send + Sync {
    /// Stores the whole content and returns its opaque key.
    async fn put(&self, file_name: &str, mime_type: &str, content: Bytes) -> RepoResult<StoredFile>;
    /// `None` when the key is malformed or does not exist.
    async fn stat(&self, key: &str) -> RepoResult<Option<FileMeta>>;
    /// Streams the content, or only the inclusive `range`, without loading the
    /// whole file in memory. `None` when the key is malformed or does not exist.
    async fn read(&self, key: &str, range: Option<ByteRange>) -> RepoResult<Option<ByteStream>>;
    /// Idempotent: deleting a key that does not exist succeeds.
    async fn delete(&self, key: &str) -> RepoResult<()>;
}

/// The file record added to a song document (`files[]`), as the legacy writes it.
#[derive(Debug, Clone, PartialEq)]
pub struct NewSongFile {
    pub id: String,
    pub song_id: String,
    pub kind: String,
    pub label: String,
    pub voice_id: Option<String>,
    pub file_name: String,
    pub storage_key: String,
    pub mime_type: String,
    pub size_bytes: u64,
    pub duration_sec: Option<i64>,
    /// ISO 8601 with milliseconds.
    pub uploaded_at: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct AttachResult {
    /// The whole updated song document (`_id` removed).
    pub song: Value,
    /// `false` when a file with the same id was already attached to the song.
    pub attached: bool,
}

/// Minimal read and update access to the `songs` and `presentations`
/// collections, only for what the file routes need.
#[async_trait]
pub trait SongFileCatalog: Send + Sync {
    /// The song that references `key` in an active (not replaced) file.
    async fn find_song_by_active_file_key(&self, key: &str) -> RepoResult<Option<SongAccessView>>;
    async fn list_presentations(&self, choir_id: &str) -> RepoResult<Vec<PresentationAccessView>>;
    /// Atomically appends the file to the song and deactivates the files it
    /// replaces. `None` when the song does not exist or is in the trash.
    async fn attach_file(
        &self,
        song_id: &str,
        file: &NewSongFile,
        mode: ReplaceMode,
        now_iso: &str,
    ) -> RepoResult<Option<AttachResult>>;
}
