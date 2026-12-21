//! In-memory file ports for unit and functional tests (no external Blob or DB).

use std::collections::{BTreeMap, HashMap};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Mutex;

use async_trait::async_trait;
use bytes::Bytes;
use serde_json::{json, Value};
use time::{Duration, OffsetDateTime};

use crate::application::error::{RepoResult, RepositoryError};
use crate::application::file_service::iso_millis;
use crate::application::file_store::{
    AttachResult, DownloadCredential, FileMeta, FileStore, NewSongFile, PendingUpload, SongFileCatalog,
    SongFileRef, UploadCredential,
};
use crate::domain::files::{is_valid_storage_key, PresentationAccessView, ReplaceMode, SongAccessView};

#[derive(Default)]
pub struct InMemoryFileStore {
    files: Mutex<HashMap<String, (String, String, Bytes)>>,
    issued_uploads: AtomicUsize,
    issued_downloads: AtomicUsize,
    fail_delete: AtomicBool,
}

impl InMemoryFileStore {
    pub fn issued_upload_count(&self) -> usize {
        self.issued_uploads.load(Ordering::SeqCst)
    }

    pub fn issued_download_count(&self) -> usize {
        self.issued_downloads.load(Ordering::SeqCst)
    }

    pub fn set_delete_failing(&self, failing: bool) {
        self.fail_delete.store(failing, Ordering::SeqCst);
    }

    pub fn len(&self) -> usize {
        self.files.lock().unwrap().len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }

    pub fn content(&self, key: &str) -> Option<Bytes> {
        self.files.lock().unwrap().get(key).map(|f| f.2.clone())
    }

    pub fn keys(&self) -> Vec<String> {
        self.files.lock().unwrap().keys().cloned().collect()
    }

    /// Test setup helper: writes an object directly to the fake bucket.
    pub fn insert_at(&self, key: &str, file_name: &str, mime_type: &str, content: Vec<u8>) {
        self.files
            .lock()
            .unwrap()
            .insert(key.to_string(), (file_name.into(), mime_type.into(), Bytes::from(content)));
    }
}

#[async_trait]
impl FileStore for InMemoryFileStore {
    async fn issue_upload(
        &self,
        key: &str,
        max_bytes: u64,
        mime_type: &str,
        ttl: Duration,
    ) -> RepoResult<UploadCredential> {
        if !is_valid_storage_key(key) {
            return Err(RepositoryError::new("invalid storage key"));
        }
        self.issued_uploads.fetch_add(1, Ordering::SeqCst);
        let expires_at = iso_millis(OffsetDateTime::now_utc() + ttl);
        let mut headers = BTreeMap::new();
        headers.insert("content-type".into(), mime_type.into());
        headers.insert("x-max-bytes".into(), max_bytes.to_string());
        Ok(UploadCredential {
            key: key.to_string(),
            upload_url: format!("https://blob.local/upload?pathname={key}"),
            upload_token: format!("tok-{key}"),
            headers,
            expires_at,
        })
    }

    async fn issue_download(&self, key: &str, ttl: Duration) -> RepoResult<DownloadCredential> {
        if !is_valid_storage_key(key) {
            return Err(RepositoryError::new("invalid storage key"));
        }
        self.issued_downloads.fetch_add(1, Ordering::SeqCst);
        let expires_at = iso_millis(OffsetDateTime::now_utc() + ttl);
        Ok(DownloadCredential {
            url: format!("https://blob.local/{key}?exp={expires_at}"),
            expires_at,
        })
    }

    async fn stat(&self, key: &str) -> RepoResult<Option<FileMeta>> {
        if !is_valid_storage_key(key) {
            return Ok(None);
        }
        Ok(self.files.lock().unwrap().get(key).map(|(name, mime, content)| FileMeta {
            file_name: name.clone(),
            mime_type: mime.clone(),
            size: content.len() as u64,
        }))
    }

    async fn delete(&self, key: &str) -> RepoResult<()> {
        if self.fail_delete.load(Ordering::SeqCst) {
            return Err(RepositoryError::new("simulated blob delete failure"));
        }
        self.files.lock().unwrap().remove(key);
        Ok(())
    }
}

#[derive(Default)]
pub struct InMemorySongFileCatalog {
    songs: Mutex<Vec<Value>>,
    presentations: Mutex<Vec<Value>>,
    pending: Mutex<HashMap<String, PendingUpload>>,
}

impl InMemorySongFileCatalog {
    pub fn add_song(&self, song: Value) {
        self.songs.lock().unwrap().push(song);
    }

    pub fn add_presentation(&self, presentation: Value) {
        self.presentations.lock().unwrap().push(presentation);
    }

    pub fn song(&self, id: &str) -> Option<Value> {
        self.songs.lock().unwrap().iter().find(|s| s["id"] == id).cloned()
    }

    pub fn pending_count(&self) -> usize {
        self.pending.lock().unwrap().len()
    }
}

fn file_json(file: &NewSongFile, version: i64) -> Value {
    let mut value = json!({
        "id": file.id,
        "songId": file.song_id,
        "type": file.kind,
        "label": file.label,
        "fileName": file.file_name,
        "storageKey": file.storage_key,
        "mimeType": file.mime_type,
        "sizeBytes": file.size_bytes,
        "active": true,
        "uploadedAt": file.uploaded_at,
        "version": version,
    });
    if let Some(voice_id) = &file.voice_id {
        value["voiceId"] = json!(voice_id);
    }
    if let Some(duration) = file.duration_sec {
        value["durationSec"] = json!(duration);
    }
    value
}

#[async_trait]
impl SongFileCatalog for InMemorySongFileCatalog {
    async fn find_song_by_active_file_key(&self, key: &str) -> RepoResult<Option<SongAccessView>> {
        let songs = self.songs.lock().unwrap();
        Ok(songs
            .iter()
            .find(|song| {
                song["files"]
                    .as_array()
                    .is_some_and(|files| files.iter().any(|f| f["storageKey"] == key && f["active"] == true))
            })
            .and_then(SongAccessView::from_json))
    }

    async fn find_song_by_id(&self, song_id: &str) -> RepoResult<Option<SongAccessView>> {
        let songs = self.songs.lock().unwrap();
        Ok(songs.iter().find(|s| s["id"] == song_id).and_then(SongAccessView::from_json))
    }

    async fn list_presentations(&self, choir_id: &str) -> RepoResult<Vec<PresentationAccessView>> {
        Ok(self
            .presentations
            .lock()
            .unwrap()
            .iter()
            .filter(|p| p["choirId"] == choir_id)
            .filter_map(PresentationAccessView::from_json)
            .collect())
    }

    async fn attach_file(
        &self,
        song_id: &str,
        file: &NewSongFile,
        mode: ReplaceMode,
        now_iso: &str,
    ) -> RepoResult<Option<AttachResult>> {
        let mut songs = self.songs.lock().unwrap();
        let Some(song) = songs.iter_mut().find(|s| s["id"] == song_id) else { return Ok(None) };
        let files = song["files"].as_array().cloned().unwrap_or_default();
        if files.iter().any(|f| f["id"] == file.id) {
            return Ok(Some(AttachResult { song: song.clone(), attached: false }));
        }
        let trashed = song.get("deleteAt").is_some_and(|v| !v.is_null());
        if trashed {
            return Ok(None);
        }
        let replaces = |f: &Value| {
            f["type"] == file.kind
                && f["label"] == file.label
                && (mode == ReplaceMode::Slot || f["fileName"] == file.file_name)
        };
        let previous = files.iter().filter(|f| replaces(f)).map(|f| f["version"].as_i64().unwrap_or(1)).max().unwrap_or(0);
        let mut next: Vec<Value> = files
            .into_iter()
            .map(|mut f| {
                if replaces(&f) {
                    f["active"] = json!(false);
                }
                f
            })
            .collect();
        next.push(file_json(file, previous + 1));
        song["files"] = json!(next);
        song["updatedAt"] = json!(now_iso);
        Ok(Some(AttachResult { song: song.clone(), attached: true }))
    }

    async fn find_song_file(&self, song_id: &str, file_id: &str) -> RepoResult<Option<SongFileRef>> {
        let songs = self.songs.lock().unwrap();
        let Some(song) = songs.iter().find(|s| s["id"] == song_id) else { return Ok(None) };
        Ok(song["files"]
            .as_array()
            .and_then(|files| files.iter().find(|f| f["id"] == file_id))
            .map(|f| SongFileRef {
                id: file_id.to_string(),
                song_id: song_id.to_string(),
                storage_key: f["storageKey"].as_str().unwrap_or("").to_string(),
            }))
    }

    async fn detach_file(&self, song_id: &str, file_id: &str, now_iso: &str) -> RepoResult<Option<Value>> {
        let mut songs = self.songs.lock().unwrap();
        let Some(song) = songs.iter_mut().find(|s| s["id"] == song_id) else { return Ok(None) };
        let Some(files) = song["files"].as_array() else { return Ok(None) };
        let before = files.len();
        let next: Vec<Value> = files.iter().filter(|f| f["id"] != file_id).cloned().collect();
        if next.len() == before {
            return Ok(None);
        }
        song["files"] = json!(next);
        song["updatedAt"] = json!(now_iso);
        Ok(Some(song.clone()))
    }

    async fn create_pending_upload(&self, upload: &PendingUpload) -> RepoResult<()> {
        self.pending.lock().unwrap().insert(upload.storage_key.clone(), upload.clone());
        Ok(())
    }

    async fn find_pending_upload(&self, key: &str) -> RepoResult<Option<PendingUpload>> {
        Ok(self.pending.lock().unwrap().get(key).cloned())
    }

    async fn delete_pending_upload(&self, key: &str) -> RepoResult<()> {
        self.pending.lock().unwrap().remove(key);
        Ok(())
    }

    async fn list_expired_pending_uploads(&self, cutoff_iso: &str) -> RepoResult<Vec<PendingUpload>> {
        Ok(self
            .pending
            .lock()
            .unwrap()
            .values()
            .filter(|p| p.created_at.as_str() <= cutoff_iso)
            .cloned()
            .collect())
    }
}
