use serde::{Deserialize, Serialize};
use serde_json::{Number, Value};
use time::{Duration, OffsetDateTime};
use unicode_normalization::UnicodeNormalization;

use super::dates::iso_millis;
use super::lenient_vec;

pub const TRASH_RETENTION_DAYS: i64 = 30;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SongFile {
    pub id: String,
    #[serde(default)]
    pub song_id: String,
    #[serde(rename = "type")]
    pub file_type: String,
    #[serde(default)]
    pub label: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub voice_id: Option<String>,
    #[serde(default)]
    pub file_name: String,
    #[serde(default)]
    pub storage_key: String,
    #[serde(default)]
    pub mime_type: String,
    pub size_bytes: Number,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub duration_sec: Option<Number>,
    #[serde(default)]
    pub active: bool,
    #[serde(default)]
    pub uploaded_at: String,
    /// Legacy variants (`original`, `opus`), `conversion` and `source` are kept as stored.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub original: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub opus: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub version: Option<Number>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub conversion: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source: Option<Value>,
}

impl SongFile {
    /// Every GridFS key the file points to (main file and legacy variants).
    pub fn storage_keys(&self) -> Vec<String> {
        let mut keys = Vec::new();
        let mut push = |key: Option<&str>| {
            if let Some(key) = key.filter(|k| !k.is_empty()) {
                if !keys.iter().any(|k| k == key) {
                    keys.push(key.to_string());
                }
            }
        };
        push(Some(&self.storage_key));
        push(self.original.as_ref().and_then(|v| v.get("storageKey")).and_then(Value::as_str));
        push(self.opus.as_ref().and_then(|v| v.get("storageKey")).and_then(Value::as_str));
        keys
    }
}

fn default_published() -> bool {
    true
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Song {
    pub id: String,
    #[serde(default)]
    pub choir_id: String,
    /// Empty string means a standalone song in the library.
    #[serde(default)]
    pub presentation_id: String,
    pub title: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub title_norm: Option<String>,
    #[serde(default)]
    pub note: Option<String>,
    #[serde(default = "default_published")]
    pub published: bool,
    /// `rascunho`, `disponivel`, `ativa` or `arquivada`. Not validated, like the legacy API.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub status: Option<String>,
    #[serde(default)]
    pub active_from: Option<String>,
    #[serde(default)]
    pub active_until: Option<String>,
    #[serde(default)]
    pub delete_at: Option<String>,
    #[serde(default)]
    pub updated_at: String,
    #[serde(default)]
    pub created_at: String,
    #[serde(default, deserialize_with = "lenient_vec")]
    pub files: Vec<SongFile>,
}

/// Lowercase, no diacritics, single spaces. Used to find duplicate titles.
pub fn normalize_title(title: &str) -> String {
    let stripped: String = title
        .nfd()
        .filter(|c| !('\u{0300}'..='\u{036f}').contains(c))
        .collect();
    stripped
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

impl Song {
    pub fn is_trashed(&self) -> bool {
        self.delete_at.as_deref().is_some_and(|v| !v.is_empty())
    }

    /// Deletion mark `now + 30 days`.
    pub fn trash_deadline(now: OffsetDateTime) -> String {
        iso_millis(now + Duration::days(TRASH_RETENTION_DAYS))
    }

    /// The chorister view only lists active files.
    pub fn with_active_files_only(mut self) -> Self {
        self.files.retain(|f| f.active);
        self
    }

    /// Every GridFS key of every file (active and inactive).
    pub fn all_storage_keys(&self) -> Vec<String> {
        let mut keys: Vec<String> = Vec::new();
        for file in &self.files {
            for key in file.storage_keys() {
                if !keys.contains(&key) {
                    keys.push(key);
                }
            }
        }
        keys
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    pub(crate) fn song(id: &str) -> Song {
        Song {
            id: id.into(),
            choir_id: "default".into(),
            presentation_id: String::new(),
            title: "Amazing Grace".into(),
            title_norm: None,
            note: None,
            published: true,
            status: Some("ativa".into()),
            active_from: None,
            active_until: None,
            delete_at: None,
            updated_at: String::new(),
            created_at: String::new(),
            files: vec![],
        }
    }

    fn file(id: &str, key: &str, active: bool) -> SongFile {
        serde_json::from_value(json!({
            "id": id, "songId": "s", "type": "audio", "label": "Full", "fileName": "a.mp3",
            "storageKey": key, "mimeType": "audio/mpeg", "sizeBytes": 10, "active": active,
            "uploadedAt": "2026-01-01T00:00:00.000Z"
        }))
        .unwrap()
    }

    #[test]
    fn title_normalization_drops_accents_case_and_extra_spaces() {
        assert_eq!(normalize_title("  Ação   de  GRAÇAS "), "acao de gracas");
        assert_eq!(normalize_title("Amazing Grace"), "amazing grace");
        assert_eq!(normalize_title("Ave\tMaria"), "ave maria");
    }

    #[test]
    fn trash_deadline_is_thirty_days_ahead() {
        let now = OffsetDateTime::from_unix_timestamp(1_800_000_000).unwrap();
        assert_eq!(Song::trash_deadline(now), "2027-02-14T08:00:00.000Z");
    }

    #[test]
    fn empty_delete_at_is_not_trashed() {
        let mut s = song("a");
        assert!(!s.is_trashed());
        s.delete_at = Some(String::new());
        assert!(!s.is_trashed());
        s.delete_at = Some("2027-01-01T00:00:00.000Z".into());
        assert!(s.is_trashed());
    }

    #[test]
    fn chorister_view_keeps_active_files_only() {
        let mut s = song("a");
        s.files = vec![file("1", "aaaaaaaaaaaaaaaaaaaaaaaa", true), file("2", "bbbbbbbbbbbbbbbbbbbbbbbb", false)];
        let s = s.with_active_files_only();
        assert_eq!(s.files.len(), 1);
        assert_eq!(s.files[0].id, "1");
    }

    #[test]
    fn storage_keys_include_legacy_variants_without_duplicates() {
        let mut f = file("1", "aaaaaaaaaaaaaaaaaaaaaaaa", true);
        f.original = Some(json!({"storageKey": "bbbbbbbbbbbbbbbbbbbbbbbb"}));
        f.opus = Some(json!({"storageKey": "aaaaaaaaaaaaaaaaaaaaaaaa"}));
        assert_eq!(
            f.storage_keys(),
            vec!["aaaaaaaaaaaaaaaaaaaaaaaa".to_string(), "bbbbbbbbbbbbbbbbbbbbbbbb".to_string()]
        );
    }

    #[test]
    fn json_uses_legacy_field_names() {
        let mut s = song("a");
        s.files = vec![file("1", "aaaaaaaaaaaaaaaaaaaaaaaa", true)];
        let json = serde_json::to_value(&s).unwrap();
        assert_eq!(json["presentationId"], "");
        assert_eq!(json["deleteAt"], Value::Null);
        assert_eq!(json["files"][0]["type"], "audio");
        assert_eq!(json["files"][0]["sizeBytes"], 10);
        assert!(json["files"][0].get("opus").is_none());
    }

    #[test]
    fn stored_document_with_missing_optionals_still_loads() {
        let s: Song = serde_json::from_value(json!({"id": "x", "title": "T", "files": null})).unwrap();
        assert!(s.published);
        assert!(s.files.is_empty());
        assert_eq!(s.presentation_id, "");
    }
}
