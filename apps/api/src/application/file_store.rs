//! Ports for direct-to-bucket binary storage and for the catalog records that
//! reference stored files. The API never proxies file bytes.

use std::collections::BTreeMap;

use async_trait::async_trait;
use serde_json::Value;
use time::Duration;

use super::error::RepoResult;
use crate::domain::files::{PresentationAccessView, ReplaceMode, SongAccessView};

/// Default TTLs for temporary upload and download credentials (60..=300 s).
pub const DEFAULT_UPLOAD_TTL_SECONDS: i64 = 300;
pub const DEFAULT_DOWNLOAD_TTL_SECONDS: i64 = 300;
/// Pending uploads older than this are eligible for orphan cleanup by cron.
pub const PENDING_UPLOAD_MAX_AGE_SECONDS: i64 = 24 * 60 * 60;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FileMeta {
    pub file_name: String,
    pub mime_type: String,
    pub size: u64,
}

/// Presigned single-object upload credential handed to the browser.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UploadCredential {
    pub key: String,
    pub upload_url: String,
    pub upload_token: String,
    /// HTTP headers the browser should attach to the direct PUT request.
    pub headers: BTreeMap<String, String>,
    /// ISO 8601 UTC timestamp with milliseconds.
    pub expires_at: String,
}

/// Presigned single-object download URL handed to the browser.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DownloadCredential {
    pub url: String,
    /// ISO 8601 UTC timestamp with milliseconds.
    pub expires_at: String,
}

#[async_trait]
pub trait FileStore: Send + Sync {
    /// Issues a short-lived upload credential restricted to one object key,
    /// maximum byte size and allowed MIME type.
    async fn issue_upload(
        &self,
        key: &str,
        max_bytes: u64,
        mime_type: &str,
        ttl: Duration,
    ) -> RepoResult<UploadCredential>;
    /// Issues a short-lived signed read URL (supporting `Range` 206).
    async fn issue_download(&self, key: &str, ttl: Duration) -> RepoResult<DownloadCredential>;
    /// Checks object existence, real byte size and MIME type. `None` when
    /// the key is malformed or does not exist.
    async fn stat(&self, key: &str) -> RepoResult<Option<FileMeta>>;
    /// Idempotent: deleting a key that does not exist succeeds.
    async fn delete(&self, key: &str) -> RepoResult<()>;
}

/// The file record added to a song document/table.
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

/// Tracks an authorized upload until it is confirmed or cleaned up.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PendingUpload {
    pub storage_key: String,
    pub song_id: String,
    pub kind: String,
    pub label: String,
    pub voice_id: Option<String>,
    pub file_name: String,
    pub mime_type: String,
    pub declared_size: u64,
    pub replace_mode: String,
    pub duration_sec: Option<i64>,
    pub created_by: String,
    /// ISO 8601 with milliseconds.
    pub created_at: String,
    /// ISO 8601 with milliseconds.
    pub expires_at: String,
}

#[derive(Debug, Clone, PartialEq)]
pub struct AttachResult {
    /// The whole updated song document (`_id` removed).
    pub song: Value,
    /// `false` when a file with the same id was already attached to the song.
    pub attached: bool,
}

/// Minimal info about a stored song file needed to delete it safely.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SongFileRef {
    pub id: String,
    pub song_id: String,
    pub storage_key: String,
}

/// Catalog access required by the file routes and maintenance cleanup.
#[async_trait]
pub trait SongFileCatalog: Send + Sync {
    /// The song that references `key` in an active (not replaced) file.
    async fn find_song_by_active_file_key(&self, key: &str) -> RepoResult<Option<SongAccessView>>;
    /// Returns the song access view when it exists (used before authorizing upload).
    async fn find_song_by_id(&self, song_id: &str) -> RepoResult<Option<SongAccessView>>;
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
    /// Finds a specific file record belonging to a song.
    async fn find_song_file(&self, song_id: &str, file_id: &str) -> RepoResult<Option<SongFileRef>>;
    /// Removes a file record from a song after its object has been deleted.
    /// Returns the updated song JSON, or `None` when song or file is missing.
    async fn detach_file(&self, song_id: &str, file_id: &str, now_iso: &str) -> RepoResult<Option<Value>>;
    /// Stores an authorized upload awaiting confirmation.
    async fn create_pending_upload(&self, upload: &PendingUpload) -> RepoResult<()>;
    async fn find_pending_upload(&self, key: &str) -> RepoResult<Option<PendingUpload>>;
    async fn delete_pending_upload(&self, key: &str) -> RepoResult<()>;
    /// Lists pending uploads created at or before `cutoff_iso`.
    async fn list_expired_pending_uploads(&self, cutoff_iso: &str) -> RepoResult<Vec<PendingUpload>>;
}
