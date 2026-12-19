//! Use cases of the file routes: serve a stored file and attach an upload to a song.

use std::sync::Arc;

use bytes::Bytes;
use serde_json::Value;
use thiserror::Error;
use time::{Duration, OffsetDateTime};

use super::clock::Clock;
use super::error::RepositoryError;
use super::file_store::{ByteStream, FileMeta, FileStore, NewSongFile, SongFileCatalog};
use crate::domain::files::{
    is_song_readable_by_choristers, is_valid_storage_key, resolve_duration, resolve_mime_type, sanitize_file_name,
    ByteRange, FileKind, ReplaceMode, MAX_FILE_BYTES, MAX_LABEL_LENGTH,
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
    #[error("file exceeds the 10 MB limit")]
    TooLarge,
    #[error("song not found: {0}")]
    SongNotFound(String),
    #[error(transparent)]
    Repository(#[from] RepositoryError),
}

/// Raw upload fields, as read from the multipart body.
#[derive(Debug, Default)]
pub struct AttachInput {
    pub song_id: String,
    pub kind: String,
    pub label: String,
    pub voice_id: Option<String>,
    pub file_id: Option<String>,
    pub replace: Option<String>,
    pub duration_sec: Option<f64>,
    pub file_name: String,
    pub declared_mime: String,
    pub content: Bytes,
}

pub struct FileService {
    store: Arc<dyn FileStore>,
    catalog: Arc<dyn SongFileCatalog>,
    clock: Arc<dyn Clock>,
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

impl FileService {
    pub fn new(store: Arc<dyn FileStore>, catalog: Arc<dyn SongFileCatalog>, clock: Arc<dyn Clock>) -> Self {
        Self { store, catalog, clock }
    }

    /// Checks access and returns the metadata. A chorister gets `Denied` for a
    /// blocked file and for a key that does not exist (same answer). A
    /// conductor gets `NotFound` for a malformed or unknown key.
    pub async fn stat(&self, key: &str, audience: Audience) -> Result<FileMeta, FileAccessError> {
        if audience == Audience::Chorister {
            self.assert_chorister_access(key).await?;
        }
        if !is_valid_storage_key(key) {
            return Err(FileAccessError::NotFound);
        }
        self.store.stat(key).await?.ok_or(FileAccessError::NotFound)
    }

    pub async fn read(&self, key: &str, range: Option<ByteRange>) -> Result<ByteStream, FileAccessError> {
        self.store.read(key, range).await?.ok_or(FileAccessError::NotFound)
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

    /// Validates, stores the content and links it to the song. Nothing is
    /// written to the store when a validation fails. If the link fails or the
    /// song does not exist, the stored copy is deleted.
    pub async fn attach(&self, input: AttachInput) -> Result<Value, AttachError> {
        let kind = FileKind::parse(&input.kind).ok_or(AttachError::Invalid("File type must be 'pdf' or 'audio'"))?;
        let mode = ReplaceMode::parse(input.replace.as_deref())
            .ok_or(AttachError::Invalid("Replace mode must be 'slot' or 'same-name'"))?;
        let raw_label = input.label.trim();
        let label = match kind {
            FileKind::Pdf if raw_label == "Other" => "Other",
            FileKind::Pdf => "PDF",
            FileKind::Audio => raw_label,
        };
        if label.is_empty() || label.chars().count() > MAX_LABEL_LENGTH {
            return Err(AttachError::Invalid("File label is required"));
        }
        let file_name =
            sanitize_file_name(&input.file_name).ok_or(AttachError::Invalid("File name is required"))?;
        if input.content.is_empty() {
            return Err(AttachError::Invalid("File is empty"));
        }
        if input.content.len() > MAX_FILE_BYTES {
            return Err(AttachError::TooLarge);
        }
        let mime_type = resolve_mime_type(kind, &input.declared_mime).ok_or(AttachError::UnsupportedMediaType)?;

        let now = self.clock.now();
        let stored = self.store.put(&file_name, &mime_type, input.content).await?;
        let file_id = input
            .file_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
        let file = NewSongFile {
            id: file_id,
            song_id: input.song_id.clone(),
            kind: kind.as_str().to_string(),
            label: label.to_string(),
            voice_id: input.voice_id.filter(|v| !v.is_empty()),
            file_name,
            storage_key: stored.key.clone(),
            mime_type,
            size_bytes: stored.size,
            duration_sec: resolve_duration(kind, input.duration_sec),
            uploaded_at: iso_millis(now),
        };

        match self.catalog.attach_file(&input.song_id, &file, mode, &iso_millis(now)).await {
            Err(error) => {
                self.discard(&stored.key).await;
                Err(error.into())
            }
            Ok(None) => {
                self.discard(&stored.key).await;
                Err(AttachError::SongNotFound(input.song_id))
            }
            Ok(Some(result)) => {
                if !result.attached {
                    // Retry of a file already linked: keep the first copy only.
                    self.discard(&stored.key).await;
                }
                Ok(result.song)
            }
        }
    }

    async fn discard(&self, key: &str) {
        if let Err(error) = self.store.delete(key).await {
            tracing::error!(cause = %error, "failed to discard orphan file");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use time::macros::datetime;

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
}
