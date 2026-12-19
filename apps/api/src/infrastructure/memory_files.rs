//! In-memory file ports for functional tests (no MongoDB).

use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;

use async_trait::async_trait;
use bytes::Bytes;
use futures_util::stream;
use mongodb::bson::oid::ObjectId;
use serde_json::{json, Value};

use crate::application::error::RepoResult;
use crate::application::file_store::{AttachResult, ByteStream, FileMeta, FileStore, NewSongFile, SongFileCatalog, StoredFile};
use crate::domain::files::{is_valid_storage_key, ByteRange, PresentationAccessView, ReplaceMode, SongAccessView};

#[derive(Default)]
pub struct InMemoryFileStore {
    files: Mutex<HashMap<String, (String, String, Bytes)>>,
    puts: AtomicUsize,
}

impl InMemoryFileStore {
    /// Number of `put` calls, including files deleted later.
    pub fn put_count(&self) -> usize {
        self.puts.load(Ordering::SeqCst)
    }

    /// Number of files currently stored.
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

    /// Stores a file directly (test setup).
    pub fn insert(&self, file_name: &str, mime_type: &str, content: Vec<u8>) -> String {
        let key = ObjectId::new().to_hex();
        self.files.lock().unwrap().insert(key.clone(), (file_name.into(), mime_type.into(), Bytes::from(content)));
        key
    }
}

#[async_trait]
impl FileStore for InMemoryFileStore {
    async fn put(&self, file_name: &str, mime_type: &str, content: Bytes) -> RepoResult<StoredFile> {
        self.puts.fetch_add(1, Ordering::SeqCst);
        let size = content.len() as u64;
        let key = ObjectId::new().to_hex();
        self.files.lock().unwrap().insert(key.clone(), (file_name.into(), mime_type.into(), content));
        Ok(StoredFile { key, size })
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

    async fn read(&self, key: &str, range: Option<ByteRange>) -> RepoResult<Option<ByteStream>> {
        let Some(content) = self.content(key) else { return Ok(None) };
        let slice = match range {
            Some(r) => content.slice(r.start as usize..=r.end as usize),
            None => content,
        };
        // Emit small pieces, like a real streaming store.
        let pieces: Vec<RepoResult<Bytes>> = slice.chunks(4096).map(|c| Ok(Bytes::copy_from_slice(c))).collect();
        Ok(Some(Box::pin(stream::iter(pieces))))
    }

    async fn delete(&self, key: &str) -> RepoResult<()> {
        self.files.lock().unwrap().remove(key);
        Ok(())
    }
}

#[derive(Default)]
pub struct InMemorySongFileCatalog {
    songs: Mutex<Vec<Value>>,
    presentations: Mutex<Vec<Value>>,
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
}
