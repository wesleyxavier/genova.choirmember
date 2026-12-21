//! Use cases of the direct-to-Blob file routes: authorize upload, confirm upload,
//! issue signed download URL and delete a file. No file bytes pass through the API.

use std::sync::Arc;

use serde_json::Value;
use thiserror::Error;
use time::{Duration, OffsetDateTime};

use super::clock::Clock;
use super::error::RepositoryError;
use super::file_store::{
    DownloadCredential, FileStore, NewSongFile, PendingUpload, SongFileCatalog, UploadCredential,
    DEFAULT_DOWNLOAD_TTL_SECONDS, DEFAULT_UPLOAD_TTL_SECONDS,
};
use crate::domain::files::{
    build_storage_key, is_song_readable_by_choristers, is_valid_storage_key, resolve_duration,
    resolve_mime_type, sanitize_file_name, FileKind, ReplaceMode, MAX_FILE_BYTES, MAX_LABEL_LENGTH,
};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Audience {
    Conductor,
    Chorister,
}

#[derive(Debug, Error)]
pub enum FileAccessError {
    /// A chorister asked for a file it cannot read (or that does not exist).
    #[error("file is not available to choristers")]
    Denied,
    #[error("file not found")]
    NotFound,
    #[error(transparent)]
    Repository(#[from] RepositoryError),
}

#[derive(Debug, Error)]
pub enum AttachError {
    #[error("{0}")]
    Invalid(&'static str),
    #[error("unsupported media type")]
    UnsupportedMediaType,
    #[error("file exceeds the 4.5 MB limit")]
    TooLarge,
    #[error("song not found: {0}")]
    SongNotFound(String),
    #[error("file not found")]
    FileNotFound,
    #[error(transparent)]
    Repository(#[from] RepositoryError),
}

/// Request fields to authorize a direct upload to the bucket.
#[derive(Debug, Clone, Default)]
pub struct AuthorizeInput {
    pub song_id: String,
    pub kind: String,
    pub label: String,
    pub voice_id: Option<String>,
    pub replace: Option<String>,
    pub duration_sec: Option<f64>,
    pub file_name: String,
    pub declared_mime: String,
    pub size_bytes: u64,
    pub created_by: String,
    /// Optional explicit key override (used in tests or `e2e-` prefixes).
    pub key_prefix: Option<String>,
}

/// Request fields to confirm a direct upload already sent to the bucket.
#[derive(Debug, Clone, Default)]
pub struct ConfirmInput {
    pub song_id: String,
    pub key: String,
    pub kind: Option<String>,
    pub label: Option<String>,
    pub voice_id: Option<String>,
    pub file_id: Option<String>,
    pub replace: Option<String>,
    pub duration_sec: Option<f64>,
    pub file_name: Option<String>,
    pub declared_mime: Option<String>,
}

pub struct FileService {
    store: Arc<dyn FileStore>,
    catalog: Arc<dyn SongFileCatalog>,
    clock: Arc<dyn Clock>,
    upload_ttl: Duration,
    download_ttl: Duration,
}

/// `2026-12-18T10:20:30.123Z`, like `Date.prototype.toISOString`.
pub fn iso_millis(value: OffsetDateTime) -> String {
    let v = value.to_offset(time::UtcOffset::UTC);
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.{:03}Z",
        v.year(),
        u8::from(v.month()),
        v.day(),
        v.hour(),
        v.minute(),
        v.second(),
        v.millisecond()
    )
}

/// Calendar date in America/Sao_Paulo (UTC-3, no daylight saving since 2019).
pub fn today_in_brasilia(now: OffsetDateTime) -> String {
    let local = now.to_offset(time::UtcOffset::UTC) - Duration::hours(3);
    format!("{:04}-{:02}-{:02}", local.year(), u8::from(local.month()), local.day())
}

fn normalize_label(kind: FileKind, raw: &str) -> Result<String, AttachError> {
    let trimmed = raw.trim();
    let label = match kind {
        FileKind::Pdf if trimmed == "Other" => "Other",
        FileKind::Pdf => "PDF",
        FileKind::Audio => trimmed,
    };
    if label.is_empty() || label.chars().count() > MAX_LABEL_LENGTH {
        return Err(AttachError::Invalid("File label is required"));
    }
    Ok(label.to_string())
}

fn mime_matches(expected: &str, actual: &str) -> bool {
    let norm = |m: &str| m.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
    norm(expected) == norm(actual)
}

impl FileService {
    pub fn new(store: Arc<dyn FileStore>, catalog: Arc<dyn SongFileCatalog>, clock: Arc<dyn Clock>) -> Self {
        Self {
            store,
            catalog,
            clock,
            upload_ttl: Duration::seconds(DEFAULT_UPLOAD_TTL_SECONDS),
            download_ttl: Duration::seconds(DEFAULT_DOWNLOAD_TTL_SECONDS),
        }
    }

    pub fn with_ttls(mut self, upload_ttl: Duration, download_ttl: Duration) -> Self {
        self.upload_ttl = upload_ttl;
        self.download_ttl = download_ttl;
        self
    }

    /// Validates metadata, records a pending upload and returns a short-lived
    /// single-object upload credential. Never emits a credential when invalid.
    pub async fn authorize_upload(&self, input: AuthorizeInput) -> Result<UploadCredential, AttachError> {
        let kind = FileKind::parse(&input.kind).ok_or(AttachError::Invalid("File type must be 'pdf' or 'audio'"))?;
        let mode = ReplaceMode::parse(input.replace.as_deref())
            .ok_or(AttachError::Invalid("Replace mode must be 'slot' or 'same-name'"))?;
        let label = normalize_label(kind, &input.label)?;
        let file_name =
            sanitize_file_name(&input.file_name).ok_or(AttachError::Invalid("File name is required"))?;
        if input.size_bytes == 0 {
            return Err(AttachError::Invalid("File is empty"));
        }
        if input.size_bytes > MAX_FILE_BYTES as u64 {
            return Err(AttachError::TooLarge);
        }
        let mime_type = resolve_mime_type(kind, &input.declared_mime).ok_or(AttachError::UnsupportedMediaType)?;

        let Some(song) = self.catalog.find_song_by_id(&input.song_id).await? else {
            return Err(AttachError::SongNotFound(input.song_id));
        };
        if song.delete_at.is_some() {
            return Err(AttachError::SongNotFound(input.song_id));
        }

        let object_id = uuid::Uuid::new_v4().to_string();
        let raw_key = build_storage_key(&input.song_id, kind, &object_id);
        let key = match input.key_prefix.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            Some(prefix) => format!("{prefix}{raw_key}"),
            None => raw_key,
        };
        if !is_valid_storage_key(&key) {
            return Err(AttachError::Invalid("Invalid storage key"));
        }

        let credential = self
            .store
            .issue_upload(&key, MAX_FILE_BYTES as u64, &mime_type, self.upload_ttl)
            .await?;

        let now = self.clock.now();
        let pending = PendingUpload {
            storage_key: key.clone(),
            song_id: input.song_id,
            kind: kind.as_str().to_string(),
            label,
            voice_id: input.voice_id.filter(|v| !v.is_empty()),
            file_name,
            mime_type,
            declared_size: input.size_bytes,
            replace_mode: match mode {
                ReplaceMode::Slot => "slot".to_string(),
                ReplaceMode::SameName => "same-name".to_string(),
            },
            duration_sec: resolve_duration(kind, input.duration_sec),
            created_by: input.created_by,
            created_at: iso_millis(now),
            expires_at: credential.expires_at.clone(),
        };
        self.catalog.create_pending_upload(&pending).await?;
        Ok(credential)
    }

    /// Confirms an upload after the browser finished sending bytes directly to
    /// the bucket. Always verifies the object with `stat` before attaching.
    /// Deletes the object if validation or catalog linking fails.
    pub async fn confirm_upload(&self, input: ConfirmInput) -> Result<Value, AttachError> {
        if !is_valid_storage_key(&input.key) {
            return Err(AttachError::Invalid("Invalid storage key"));
        }

        let pending = self.catalog.find_pending_upload(&input.key).await?;
        if let Some(p) = pending.as_ref() {
            if p.song_id != input.song_id {
                return Err(AttachError::Invalid("Upload key does not belong to this song"));
            }
        }

        let kind_str = input
            .kind
            .as_deref()
            .or_else(|| pending.as_ref().map(|p| p.kind.as_str()))
            .unwrap_or("");
        let kind = FileKind::parse(kind_str).ok_or(AttachError::Invalid("File type must be 'pdf' or 'audio'"))?;
        let replace_raw = input
            .replace
            .as_deref()
            .or_else(|| pending.as_ref().map(|p| p.replace_mode.as_str()));
        let mode = ReplaceMode::parse(replace_raw)
            .ok_or(AttachError::Invalid("Replace mode must be 'slot' or 'same-name'"))?;
        let label_raw = input
            .label
            .as_deref()
            .or_else(|| pending.as_ref().map(|p| p.label.as_str()))
            .unwrap_or("");
        let label = normalize_label(kind, label_raw)?;
        let file_name_raw = input
            .file_name
            .as_deref()
            .or_else(|| pending.as_ref().map(|p| p.file_name.as_str()))
            .unwrap_or("");
        let file_name =
            sanitize_file_name(file_name_raw).ok_or(AttachError::Invalid("File name is required"))?;
        let declared_mime = input
            .declared_mime
            .as_deref()
            .or_else(|| pending.as_ref().map(|p| p.mime_type.as_str()))
            .unwrap_or("");
        let expected_mime = resolve_mime_type(kind, declared_mime).ok_or(AttachError::UnsupportedMediaType)?;

        let Some(meta) = self.store.stat(&input.key).await? else {
            return Err(AttachError::FileNotFound);
        };
        if meta.size == 0 {
            self.discard_and_clear_pending(&input.key).await;
            return Err(AttachError::Invalid("File is empty"));
        }
        if meta.size > MAX_FILE_BYTES as u64 {
            self.discard_and_clear_pending(&input.key).await;
            return Err(AttachError::TooLarge);
        }
        if !mime_matches(&expected_mime, &meta.mime_type) {
            self.discard_and_clear_pending(&input.key).await;
            return Err(AttachError::UnsupportedMediaType);
        }

        let now = self.clock.now();
        let file_id = input
            .file_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
        let voice_id = input
            .voice_id
            .or_else(|| pending.as_ref().and_then(|p| p.voice_id.clone()))
            .filter(|v| !v.is_empty());
        let duration_sec = resolve_duration(
            kind,
            input
                .duration_sec
                .or_else(|| pending.as_ref().and_then(|p| p.duration_sec.map(|d| d as f64))),
        );

        let file = NewSongFile {
            id: file_id,
            song_id: input.song_id.clone(),
            kind: kind.as_str().to_string(),
            label,
            voice_id,
            file_name,
            storage_key: input.key.clone(),
            mime_type: expected_mime,
            size_bytes: meta.size,
            duration_sec,
            uploaded_at: iso_millis(now),
        };

        match self.catalog.attach_file(&input.song_id, &file, mode, &iso_millis(now)).await {
            Err(error) => {
                self.discard_and_clear_pending(&input.key).await;
                Err(error.into())
            }
            Ok(None) => {
                self.discard_and_clear_pending(&input.key).await;
                Err(AttachError::SongNotFound(input.song_id))
            }
            Ok(Some(result)) => {
                if !result.attached {
                    // Retry of a file already linked: keep the first copy only.
                    self.discard(&input.key).await;
                }
                let _ = self.catalog.delete_pending_upload(&input.key).await;
                Ok(result.song)
            }
        }
    }

    /// Checks access and issues a short-lived signed read URL.
    /// A chorister gets `Denied` both for blocked files and unknown keys.
    /// A conductor gets `NotFound` for malformed or unknown keys.
    pub async fn issue_download(&self, key: &str, audience: Audience) -> Result<DownloadCredential, FileAccessError> {
        if audience == Audience::Chorister {
            self.assert_chorister_access(key).await?;
        }
        if !is_valid_storage_key(key) {
            return Err(FileAccessError::NotFound);
        }
        let exists = self.store.stat(key).await?.is_some();
        if !exists {
            return Err(FileAccessError::NotFound);
        }
        self.store.issue_download(key, self.download_ttl).await.map_err(FileAccessError::from)
    }

    /// Deletes the object from the bucket first, then removes the record from
    /// the catalog. If the bucket fails, the catalog record stays for retry.
    pub async fn delete_file(&self, song_id: &str, file_id: &str) -> Result<Value, AttachError> {
        let Some(file_ref) = self.catalog.find_song_file(song_id, file_id).await? else {
            return Err(AttachError::FileNotFound);
        };
        if !file_ref.storage_key.is_empty() {
            self.store.delete(&file_ref.storage_key).await?;
        }
        let now = iso_millis(self.clock.now());
        self.catalog
            .detach_file(song_id, file_id, &now)
            .await?
            .ok_or(AttachError::FileNotFound)
    }

    async fn assert_chorister_access(&self, key: &str) -> Result<(), FileAccessError> {
        let Some(song) = self.catalog.find_song_by_active_file_key(key).await? else {
            return Err(FileAccessError::Denied);
        };
        let presentations = self.catalog.list_presentations(&song.choir_id).await?;
        let today = today_in_brasilia(self.clock.now());
        if is_song_readable_by_choristers(&song, &presentations, &today) {
            Ok(())
        } else {
            Err(FileAccessError::Denied)
        }
    }

    async fn discard(&self, key: &str) {
        if let Err(error) = self.store.delete(key).await {
            tracing::error!(cause = %error, "failed to discard orphan file");
        }
    }

    async fn discard_and_clear_pending(&self, key: &str) {
        self.discard(key).await;
        if let Err(error) = self.catalog.delete_pending_upload(key).await {
            tracing::error!(cause = %error, "failed to remove pending upload record");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::clock::FakeClock;
    use crate::infrastructure::memory_files::{InMemoryFileStore, InMemorySongFileCatalog};
    use serde_json::json;
    use time::macros::datetime;

    fn setup() -> (Arc<InMemoryFileStore>, Arc<InMemorySongFileCatalog>, FileService) {
        let store = Arc::new(InMemoryFileStore::default());
        let catalog = Arc::new(InMemorySongFileCatalog::default());
        let clock = Arc::new(FakeClock::new(datetime!(2026-12-20 12:00:00 UTC)));
        catalog.add_song(json!({
            "id": "s1",
            "choirId": "c1",
            "presentationId": "",
            "title": "Hymn 1",
            "status": "ativa",
            "published": true,
            "files": []
        }));
        let service = FileService::new(store.clone(), catalog.clone(), clock);
        (store, catalog, service)
    }

    #[test]
    fn iso_millis_matches_javascript_format() {
        assert_eq!(iso_millis(datetime!(2026-12-18 10:20:30.123 UTC)), "2026-12-18T10:20:30.123Z");
        assert_eq!(iso_millis(datetime!(2026-01-02 03:04:05 UTC)), "2026-01-02T03:04:05.000Z");
    }

    #[test]
    fn brasilia_date_is_utc_minus_three() {
        assert_eq!(today_in_brasilia(datetime!(2026-12-18 02:59:00 UTC)), "2026-12-17");
        assert_eq!(today_in_brasilia(datetime!(2026-12-18 03:00:00 UTC)), "2026-12-18");
    }

    #[tokio::test]
    async fn authorize_rejects_oversized_and_bad_mime_without_issuing_token() {
        let (store, _, service) = setup();
        let err = service
            .authorize_upload(AuthorizeInput {
                song_id: "s1".into(),
                kind: "pdf".into(),
                label: "PDF".into(),
                file_name: "big.pdf".into(),
                declared_mime: "application/pdf".into(),
                size_bytes: 5 * 1024 * 1024,
                created_by: "r@x.y".into(),
                ..Default::default()
            })
            .await
            .unwrap_err();
        assert!(matches!(err, AttachError::TooLarge));
        assert_eq!(store.issued_upload_count(), 0);

        let err = service
            .authorize_upload(AuthorizeInput {
                song_id: "s1".into(),
                kind: "pdf".into(),
                label: "PDF".into(),
                file_name: "bad.png".into(),
                declared_mime: "image/png".into(),
                size_bytes: 1024,
                created_by: "r@x.y".into(),
                ..Default::default()
            })
            .await
            .unwrap_err();
        assert!(matches!(err, AttachError::UnsupportedMediaType));
        assert_eq!(store.issued_upload_count(), 0);
    }

    #[tokio::test]
    async fn confirm_deletes_oversized_object_and_rejects() {
        let (store, catalog, service) = setup();
        let cred = service
            .authorize_upload(AuthorizeInput {
                song_id: "s1".into(),
                kind: "pdf".into(),
                label: "PDF".into(),
                file_name: "lied.pdf".into(),
                declared_mime: "application/pdf".into(),
                size_bytes: 1024,
                created_by: "r@x.y".into(),
                ..Default::default()
            })
            .await
            .unwrap();
        store.insert_at(&cred.key, "lied.pdf", "application/pdf", vec![0u8; MAX_FILE_BYTES + 10]);

        let err = service
            .confirm_upload(ConfirmInput { song_id: "s1".into(), key: cred.key.clone(), ..Default::default() })
            .await
            .unwrap_err();
        assert!(matches!(err, AttachError::TooLarge));
        assert!(store.content(&cred.key).is_none());
        assert!(catalog.song("s1").unwrap()["files"].as_array().unwrap().is_empty());
    }

    #[tokio::test]
    async fn confirm_missing_object_returns_not_found() {
        let (_, catalog, service) = setup();
        let cred = service
            .authorize_upload(AuthorizeInput {
                song_id: "s1".into(),
                kind: "pdf".into(),
                label: "PDF".into(),
                file_name: "ghost.pdf".into(),
                declared_mime: "application/pdf".into(),
                size_bytes: 1024,
                created_by: "r@x.y".into(),
                ..Default::default()
            })
            .await
            .unwrap();
        let err = service
            .confirm_upload(ConfirmInput { song_id: "s1".into(), key: cred.key, ..Default::default() })
            .await
            .unwrap_err();
        assert!(matches!(err, AttachError::FileNotFound));
        assert!(catalog.song("s1").unwrap()["files"].as_array().unwrap().is_empty());
    }

    #[tokio::test]
    async fn confirm_duplicate_file_id_discards_new_copy_and_returns_existing() {
        let (store, _, service) = setup();
        let c1 = service
            .authorize_upload(AuthorizeInput {
                song_id: "s1".into(),
                kind: "pdf".into(),
                label: "PDF".into(),
                file_name: "a.pdf".into(),
                declared_mime: "application/pdf".into(),
                size_bytes: 10,
                created_by: "r@x.y".into(),
                ..Default::default()
            })
            .await
            .unwrap();
        store.insert_at(&c1.key, "a.pdf", "application/pdf", b"hello12345".to_vec());
        service
            .confirm_upload(ConfirmInput {
                song_id: "s1".into(),
                key: c1.key.clone(),
                file_id: Some("fid-1".into()),
                ..Default::default()
            })
            .await
            .unwrap();

        let c2 = service
            .authorize_upload(AuthorizeInput {
                song_id: "s1".into(),
                kind: "pdf".into(),
                label: "PDF".into(),
                file_name: "a.pdf".into(),
                declared_mime: "application/pdf".into(),
                size_bytes: 10,
                created_by: "r@x.y".into(),
                ..Default::default()
            })
            .await
            .unwrap();
        store.insert_at(&c2.key, "a.pdf", "application/pdf", b"hello12345".to_vec());
        let song = service
            .confirm_upload(ConfirmInput {
                song_id: "s1".into(),
                key: c2.key.clone(),
                file_id: Some("fid-1".into()),
                ..Default::default()
            })
            .await
            .unwrap();
        assert_eq!(song["files"].as_array().unwrap().len(), 1);
        assert!(store.content(&c1.key).is_some());
        assert!(store.content(&c2.key).is_none());
    }

    #[tokio::test]
    async fn issue_download_enforces_chorister_access() {
        let (store, catalog, service) = setup();
        catalog.add_song(json!({
            "id": "draft",
            "choirId": "c1",
            "presentationId": "",
            "title": "Draft",
            "status": "rascunho",
            "published": false,
            "files": [{
                "id": "f-draft",
                "songId": "draft",
                "type": "pdf",
                "label": "PDF",
                "fileName": "d.pdf",
                "storageKey": "draft--1.pdf",
                "mimeType": "application/pdf",
                "sizeBytes": 4,
                "active": true
            }]
        }));
        store.insert_at("draft--1.pdf", "d.pdf", "application/pdf", b"data".to_vec());
        store.insert_at("pub--1.pdf", "p.pdf", "application/pdf", b"data".to_vec());
        catalog.add_song(json!({
            "id": "pub",
            "choirId": "c1",
            "presentationId": "",
            "title": "Pub",
            "status": "ativa",
            "published": true,
            "files": [{
                "id": "f-pub",
                "songId": "pub",
                "type": "pdf",
                "label": "PDF",
                "fileName": "p.pdf",
                "storageKey": "pub--1.pdf",
                "mimeType": "application/pdf",
                "sizeBytes": 4,
                "active": true
            }]
        }));

        assert!(service.issue_download("pub--1.pdf", Audience::Chorister).await.is_ok());
        assert!(matches!(
            service.issue_download("draft--1.pdf", Audience::Chorister).await,
            Err(FileAccessError::Denied)
        ));
        assert!(matches!(
            service.issue_download("missing--1.pdf", Audience::Chorister).await,
            Err(FileAccessError::Denied)
        ));
        assert!(matches!(
            service.issue_download("../bad", Audience::Conductor).await,
            Err(FileAccessError::NotFound)
        ));
    }

    #[tokio::test]
    async fn delete_file_keeps_record_when_store_fails() {
        let (store, catalog, service) = setup();
        catalog.add_song(json!({
            "id": "s2",
            "choirId": "c1",
            "presentationId": "",
            "title": "Song 2",
            "status": "ativa",
            "published": true,
            "files": [{
                "id": "f1",
                "songId": "s2",
                "type": "pdf",
                "label": "PDF",
                "fileName": "s2.pdf",
                "storageKey": "s2--1.pdf",
                "mimeType": "application/pdf",
                "sizeBytes": 4,
                "active": true
            }]
        }));
        store.insert_at("s2--1.pdf", "s2.pdf", "application/pdf", b"data".to_vec());
        store.set_delete_failing(true);

        let err = service.delete_file("s2", "f1").await.unwrap_err();
        assert!(matches!(err, AttachError::Repository(_)));
        assert_eq!(catalog.song("s2").unwrap()["files"].as_array().unwrap().len(), 1);

        store.set_delete_failing(false);
        let updated = service.delete_file("s2", "f1").await.unwrap();
        assert!(updated["files"].as_array().unwrap().is_empty());
        assert!(store.content("s2--1.pdf").is_none());
    }
}
