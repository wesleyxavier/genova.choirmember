//! Pure rules for song files: byte ranges, file names, media types and the
//! chorister access rule. No I/O.

use serde_json::Value;

/// PDF and audio share the same limit: 4.5 MiB (4,718,592 bytes).
pub const MAX_FILE_BYTES: usize = 9 * 512 * 1024;
pub const MAX_LABEL_LENGTH: usize = 100;
pub const MAX_FILE_NAME_CHARS: usize = 255;
pub const MAX_STORAGE_KEY_LEN: usize = 512;
pub const DEFAULT_MIME_TYPE: &str = "application/octet-stream";
pub const PDF_MIME_TYPE: &str = "application/pdf";
pub const AUDIO_MIME_TYPE: &str = "audio/mp4";

// ---------------------------------------------------------------- keys

/// A storage key is a safe relative object pathname (flat or slash-separated)
/// using ASCII `[A-Za-z0-9._/-]`, with no empty, `.` or `..` segments and no
/// leading/trailing slash.
pub fn is_valid_storage_key(key: &str) -> bool {
    if key.is_empty() || key.len() > MAX_STORAGE_KEY_LEN {
        return false;
    }
    if key.starts_with('/') || key.ends_with('/') {
        return false;
    }
    if !key.bytes().all(|b| b.is_ascii_alphanumeric() || b"._/-".contains(&b)) {
        return false;
    }
    key.split('/').all(|seg| !seg.is_empty() && seg != "." && seg != "..")
}

/// Builds a flat, URL-safe Blob key so `/api/files/{key}/url` needs no slashes.
pub fn build_storage_key(song_id: &str, kind: FileKind, object_id: &str) -> String {
    let prefix: String = song_id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '-' })
        .take(64)
        .collect();
    let prefix = if prefix.trim_matches('-').is_empty() { "song" } else { prefix.trim_matches('-') };
    let ext = match kind {
        FileKind::Pdf => "pdf",
        FileKind::Audio => "m4a",
    };
    format!("{prefix}--{object_id}.{ext}")
}

// -------------------------------------------------------------- ranges

/// Inclusive byte interval.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ByteRange {
    pub start: u64,
    pub end: u64,
}

impl ByteRange {
    /// Number of bytes in the interval (never zero).
    pub fn byte_len(&self) -> u64 {
        self.end - self.start + 1
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RangeOutcome {
    /// No usable range (absent, malformed, multiple ranges): answer with the whole file.
    Full,
    Partial(ByteRange),
    /// Answer `416`.
    Unsatisfiable,
}

/// Resolves a `Range` header against a file of `size` bytes. Same rules as the
/// legacy `parseByteRange`: only a single `bytes=a-b`, `bytes=a-` or `bytes=-n`.
pub fn parse_byte_range(header: Option<&str>, size: u64) -> RangeOutcome {
    let Some(header) = header else { return RangeOutcome::Full };
    let header = header.trim();
    let Some(spec) = header.get(..6).filter(|p| p.eq_ignore_ascii_case("bytes=")).map(|_| &header[6..]) else {
        return RangeOutcome::Full;
    };
    let Some((raw_start, raw_end)) = spec.split_once('-') else { return RangeOutcome::Full };
    let all_digits = |s: &str| s.bytes().all(|b| b.is_ascii_digit());
    if !all_digits(raw_start) || !all_digits(raw_end) || (raw_start.is_empty() && raw_end.is_empty()) {
        return RangeOutcome::Full;
    }

    if raw_start.is_empty() {
        let Ok(suffix) = raw_end.parse::<u64>() else { return RangeOutcome::Full };
        if suffix == 0 || size == 0 {
            return RangeOutcome::Unsatisfiable;
        }
        return RangeOutcome::Partial(ByteRange { start: size.saturating_sub(suffix), end: size - 1 });
    }

    // A number too large for u64 is certainly past the end of the file.
    let Ok(start) = raw_start.parse::<u64>() else { return RangeOutcome::Unsatisfiable };
    let end = if raw_end.is_empty() { None } else { raw_end.parse::<u64>().ok().or(Some(u64::MAX)) };
    if let Some(end) = end {
        if end < start {
            return RangeOutcome::Full;
        }
    }
    if start >= size {
        return RangeOutcome::Unsatisfiable;
    }
    let end = end.map_or(size - 1, |e| e.min(size - 1));
    RangeOutcome::Partial(ByteRange { start, end })
}

// ---------------------------------------------------------- file names

/// Keeps only the last path segment and drops control characters (including
/// NUL). `../../x.pdf` becomes `x.pdf`. Returns `None` when nothing usable
/// remains (empty, `.` or `..`).
pub fn sanitize_file_name(raw: &str) -> Option<String> {
    let last = raw.rsplit(['/', '\\']).next().unwrap_or("");
    let cleaned: String = last.chars().filter(|c| !c.is_control()).collect();
    let cleaned = cleaned.trim();
    if cleaned.is_empty() || cleaned == "." || cleaned == ".." {
        return None;
    }
    Some(cleaned.chars().take(MAX_FILE_NAME_CHARS).collect())
}

// ---------------------------------------------------------- media types

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum FileKind {
    Pdf,
    Audio,
}

impl FileKind {
    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "pdf" => Some(FileKind::Pdf),
            "audio" => Some(FileKind::Audio),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            FileKind::Pdf => "pdf",
            FileKind::Audio => "audio",
        }
    }
}

/// Media type of an audio upload: only `audio/mp4` (AAC LC in `.m4a`).
/// Opus and other legacy formats are rejected for new uploads.
pub fn is_allowed_audio_mime(mime: &str) -> bool {
    let mut parts = mime.split(';');
    let essence = parts.next().unwrap_or("").trim();
    if !essence.eq_ignore_ascii_case(AUDIO_MIME_TYPE) {
        return false;
    }
    parts.all(|param| {
        let param = param.trim();
        !param.is_empty()
            && param.bytes().all(|b| b.is_ascii_alphanumeric() || b"_.+=-".contains(&b))
    })
}

/// Allowlist of stored media types. Returns the value to store, or `None`
/// when the declared type is not allowed.
/// - PDF: `application/pdf` (an empty or `application/octet-stream` declaration is
///   accepted because some browsers send it) is always stored as `application/pdf`.
/// - Audio: `audio/mp4` (`.m4a`) only.
pub fn resolve_mime_type(kind: FileKind, declared: &str) -> Option<String> {
    let declared = declared.trim();
    match kind {
        FileKind::Pdf => {
            let essence = declared.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
            matches!(essence.as_str(), "" | PDF_MIME_TYPE | DEFAULT_MIME_TYPE).then(|| PDF_MIME_TYPE.to_string())
        }
        FileKind::Audio => is_allowed_audio_mime(declared).then(|| AUDIO_MIME_TYPE.to_string()),
    }
}

/// Audio length: finite, greater than 0 and below one day. Rounded.
pub fn resolve_duration(kind: FileKind, duration: Option<f64>) -> Option<i64> {
    if kind != FileKind::Audio {
        return None;
    }
    duration
        .filter(|d| d.is_finite() && *d > 0.0 && *d < 86_400.0)
        .map(|d| d.round() as i64)
}

// ------------------------------------------------------- replace mode

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ReplaceMode {
    /// The new file replaces the active files of the same type and label.
    Slot,
    /// It replaces only the active file of the same type, label and file name.
    SameName,
}

impl ReplaceMode {
    pub fn parse(value: Option<&str>) -> Option<Self> {
        match value {
            None | Some("slot") => Some(ReplaceMode::Slot),
            Some("same-name") => Some(ReplaceMode::SameName),
            _ => None,
        }
    }
}

// ------------------------------------------------------ chorister access

/// What the access rule needs from a song document.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SongAccessView {
    pub id: String,
    pub choir_id: String,
    pub presentation_id: String,
    pub status: Option<String>,
    pub published: Option<bool>,
    pub delete_at: Option<String>,
    pub active_from: Option<String>,
    pub active_until: Option<String>,
}

/// What the access rule needs from a presentation document.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PresentationAccessView {
    pub id: String,
    pub choir_id: String,
    pub published: Option<bool>,
    pub status: Option<String>,
    pub active_from: Option<String>,
    pub active_until: Option<String>,
    pub song_ids: Vec<String>,
}

fn string_field(value: &Value, name: &str) -> Option<String> {
    value.get(name).and_then(Value::as_str).filter(|s| !s.is_empty()).map(str::to_string)
}

impl SongAccessView {
    pub fn from_json(value: &Value) -> Option<Self> {
        Some(Self {
            id: string_field(value, "id")?,
            choir_id: string_field(value, "choirId").unwrap_or_default(),
            presentation_id: string_field(value, "presentationId").unwrap_or_default(),
            status: string_field(value, "status"),
            published: value.get("published").and_then(Value::as_bool),
            delete_at: string_field(value, "deleteAt"),
            active_from: string_field(value, "activeFrom"),
            active_until: string_field(value, "activeUntil"),
        })
    }
}

impl PresentationAccessView {
    pub fn from_json(value: &Value) -> Option<Self> {
        let song_ids = value
            .get("songs")
            .and_then(Value::as_array)
            .map(|songs| songs.iter().filter_map(|s| string_field(s, "songId")).collect())
            .unwrap_or_default();
        Some(Self {
            id: string_field(value, "id")?,
            choir_id: string_field(value, "choirId").unwrap_or_default(),
            published: value.get("published").and_then(Value::as_bool),
            status: string_field(value, "status"),
            active_from: string_field(value, "activeFrom"),
            active_until: string_field(value, "activeUntil"),
            song_ids,
        })
    }
}

/// Inclusive window `from <= today <= until` on `YYYY-MM-DD` strings.
fn within_period(from: &Option<String>, until: &Option<String>, today: &str) -> bool {
    if from.as_deref().is_some_and(|f| today < f) {
        return false;
    }
    if until.as_deref().is_some_and(|u| today > u) {
        return false;
    }
    true
}

fn presentation_is_active(p: &PresentationAccessView, today: &str) -> bool {
    p.published != Some(false)
        && !matches!(p.status.as_deref(), Some("preparacao") | Some("arquivada"))
        && within_period(&p.active_from, &p.active_until, today)
}

fn presentation_contains(p: &PresentationAccessView, song: &SongAccessView) -> bool {
    (!song.presentation_id.is_empty() && p.id == song.presentation_id) || p.song_ids.contains(&song.id)
}

fn song_is_visible(song: &SongAccessView) -> bool {
    song.delete_at.is_none()
        && song.published != Some(false)
        && !matches!(song.status.as_deref(), Some("rascunho") | Some("arquivada"))
}

fn song_is_active(song: &SongAccessView, presentations: &[PresentationAccessView], today: &str) -> bool {
    if !song_is_visible(song) {
        return false;
    }
    let containing: Vec<&PresentationAccessView> = presentations
        .iter()
        .filter(|p| p.choir_id == song.choir_id && presentation_contains(p, song))
        .collect();
    if song.status.as_deref() == Some("disponivel") || !containing.is_empty() {
        return containing.iter().any(|p| presentation_is_active(p, today));
    }
    within_period(&song.active_from, &song.active_until, today)
}

/// A chorister may read the song: it is active, or marked `disponivel`.
/// `today` is `YYYY-MM-DD` in the America/Sao_Paulo time zone.
pub fn is_song_readable_by_choristers(
    song: &SongAccessView,
    presentations: &[PresentationAccessView],
    today: &str,
) -> bool {
    if !song_is_visible(song) {
        return false;
    }
    if song.status.as_deref() == Some("disponivel") {
        return true;
    }
    song_is_active(song, presentations, today)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn r(header: &str, size: u64) -> RangeOutcome {
        parse_byte_range(Some(header), size)
    }

    fn part(start: u64, end: u64) -> RangeOutcome {
        RangeOutcome::Partial(ByteRange { start, end })
    }

    #[test]
    fn range_absent_or_malformed_means_full() {
        assert_eq!(parse_byte_range(None, 1000), RangeOutcome::Full);
        assert_eq!(r("items=0-9", 1000), RangeOutcome::Full);
        assert_eq!(r("bytes=abc", 1000), RangeOutcome::Full);
        assert_eq!(r("bytes=-", 1000), RangeOutcome::Full);
        assert_eq!(r("bytes=0-9,20-29", 1000), RangeOutcome::Full);
        assert_eq!(r("bytes=a-9", 1000), RangeOutcome::Full);
        assert_eq!(r("bytes=50-10", 1000), RangeOutcome::Full);
    }

    #[test]
    fn range_closed_open_and_suffix() {
        assert_eq!(r("bytes=0-99", 1000), part(0, 99));
        assert_eq!(r("bytes=2000-", 3000), part(2000, 2999));
        assert_eq!(r("bytes=-50", 1000), part(950, 999));
        assert_eq!(r("BYTES=10-19", 1000), part(10, 19));
    }

    #[test]
    fn range_end_is_clamped_and_suffix_larger_than_file_returns_whole_file() {
        assert_eq!(r("bytes=900-5000", 1000), part(900, 999));
        assert_eq!(r("bytes=-5000", 1000), part(0, 999));
    }

    #[test]
    fn range_unsatisfiable_cases() {
        assert_eq!(r("bytes=1000-", 1000), RangeOutcome::Unsatisfiable);
        assert_eq!(r("bytes=999999999-", 1000), RangeOutcome::Unsatisfiable);
        assert_eq!(r("bytes=-0", 1000), RangeOutcome::Unsatisfiable);
        assert_eq!(r("bytes=0-0", 0), RangeOutcome::Unsatisfiable);
        assert_eq!(r("bytes=99999999999999999999999-", 1000), RangeOutcome::Unsatisfiable);
    }

    #[test]
    fn range_length() {
        assert_eq!(ByteRange { start: 0, end: 99 }.byte_len(), 100);
    }

    #[test]
    fn max_file_bytes_is_four_and_a_half_mib() {
        assert_eq!(MAX_FILE_BYTES, 4_718_592);
    }

    #[test]
    fn storage_key_accepts_safe_blob_paths_and_rejects_malformed() {
        assert!(is_valid_storage_key("0123456789abcdef01234567"));
        assert!(is_valid_storage_key("song-1--uuid.pdf"));
        assert!(is_valid_storage_key("songs/s1/file_1.m4a"));
        assert!(is_valid_storage_key("e2e-abc-123.pdf"));
        assert!(!is_valid_storage_key(""));
        assert!(!is_valid_storage_key("/leading.pdf"));
        assert!(!is_valid_storage_key("trailing/"));
        assert!(!is_valid_storage_key("../escape.pdf"));
        assert!(!is_valid_storage_key("a/../b.pdf"));
        assert!(!is_valid_storage_key("a//b.pdf"));
        assert!(!is_valid_storage_key("bad\\slash.pdf"));
        assert!(!is_valid_storage_key("space name.pdf"));
        assert!(!is_valid_storage_key(&"a".repeat(MAX_STORAGE_KEY_LEN + 1)));
    }

    #[test]
    fn build_storage_key_is_flat_and_uses_expected_extension() {
        assert_eq!(build_storage_key("song/1", FileKind::Pdf, "abc"), "song-1--abc.pdf");
        assert_eq!(build_storage_key("song_2", FileKind::Audio, "def"), "song_2--def.m4a");
        assert_eq!(build_storage_key("", FileKind::Pdf, "xyz"), "song--xyz.pdf");
    }

    #[test]
    fn file_name_traversal_is_reduced_to_the_last_segment() {
        assert_eq!(sanitize_file_name("../../x.pdf").as_deref(), Some("x.pdf"));
        assert_eq!(sanitize_file_name("..\\..\\win\\x.pdf").as_deref(), Some("x.pdf"));
        assert_eq!(sanitize_file_name("/etc/passwd").as_deref(), Some("passwd"));
        assert_eq!(sanitize_file_name("Amazing Grace.pdf").as_deref(), Some("Amazing Grace.pdf"));
    }

    #[test]
    fn file_name_drops_control_characters_and_rejects_empty_names() {
        assert_eq!(sanitize_file_name("a\0b.pdf").as_deref(), Some("ab.pdf"));
        assert_eq!(sanitize_file_name("a\r\nb.pdf").as_deref(), Some("ab.pdf"));
        assert_eq!(sanitize_file_name(""), None);
        assert_eq!(sanitize_file_name("   "), None);
        assert_eq!(sanitize_file_name(".."), None);
        assert_eq!(sanitize_file_name("dir/"), None);
        assert_eq!(sanitize_file_name("\0"), None);
    }

    #[test]
    fn file_name_is_truncated() {
        let long = "a".repeat(400);
        assert_eq!(sanitize_file_name(&long).unwrap().chars().count(), MAX_FILE_NAME_CHARS);
    }

    #[test]
    fn mime_allowlist_for_pdf() {
        assert_eq!(resolve_mime_type(FileKind::Pdf, "application/pdf").as_deref(), Some("application/pdf"));
        assert_eq!(resolve_mime_type(FileKind::Pdf, "Application/PDF; x=1").as_deref(), Some("application/pdf"));
        assert_eq!(resolve_mime_type(FileKind::Pdf, "").as_deref(), Some("application/pdf"));
        assert_eq!(resolve_mime_type(FileKind::Pdf, "application/octet-stream").as_deref(), Some("application/pdf"));
        assert_eq!(resolve_mime_type(FileKind::Pdf, "text/html"), None);
        assert_eq!(resolve_mime_type(FileKind::Pdf, "audio/mpeg"), None);
    }

    #[test]
    fn mime_allowlist_for_audio() {
        assert_eq!(resolve_mime_type(FileKind::Audio, "audio/mp4").as_deref(), Some("audio/mp4"));
        assert_eq!(resolve_mime_type(FileKind::Audio, "Audio/MP4; codecs=mp4a.40.2").as_deref(), Some("audio/mp4"));
        for bad in [
            "",
            "text/html",
            "application/pdf",
            "audio/ogg",
            "audio/ogg; codecs=opus",
            "audio/mpeg",
            "audio/webm",
            "video/webm",
            "audio/x-m4a",
            "audio/mp4\r\nX: y",
            "image/png",
        ] {
            assert_eq!(resolve_mime_type(FileKind::Audio, bad), None, "{bad:?}");
        }
    }

    #[test]
    fn file_kind_and_replace_mode_parsing() {
        assert_eq!(FileKind::parse("pdf"), Some(FileKind::Pdf));
        assert_eq!(FileKind::parse("audio"), Some(FileKind::Audio));
        assert_eq!(FileKind::parse("video"), None);
        assert_eq!(FileKind::parse(""), None);
        assert_eq!(ReplaceMode::parse(None), Some(ReplaceMode::Slot));
        assert_eq!(ReplaceMode::parse(Some("slot")), Some(ReplaceMode::Slot));
        assert_eq!(ReplaceMode::parse(Some("same-name")), Some(ReplaceMode::SameName));
        assert_eq!(ReplaceMode::parse(Some("nope")), None);
    }

    #[test]
    fn duration_rules() {
        assert_eq!(resolve_duration(FileKind::Audio, Some(12.4)), Some(12));
        assert_eq!(resolve_duration(FileKind::Audio, Some(0.0)), None);
        assert_eq!(resolve_duration(FileKind::Audio, Some(86_400.0)), None);
        assert_eq!(resolve_duration(FileKind::Audio, Some(f64::NAN)), None);
        assert_eq!(resolve_duration(FileKind::Pdf, Some(10.0)), None);
        assert_eq!(resolve_duration(FileKind::Audio, None), None);
    }

    fn song(extra: Value) -> SongAccessView {
        let mut base = json!({"id": "s1", "choirId": "c1", "presentationId": "", "status": "ativa"});
        base.as_object_mut().unwrap().extend(extra.as_object().unwrap().clone());
        SongAccessView::from_json(&base).unwrap()
    }

    fn presentation(extra: Value) -> PresentationAccessView {
        let mut base = json!({"id": "p1", "choirId": "c1", "songs": [{"songId": "s1"}]});
        base.as_object_mut().unwrap().extend(extra.as_object().unwrap().clone());
        PresentationAccessView::from_json(&base).unwrap()
    }

    const TODAY: &str = "2026-12-18";

    #[test]
    fn standalone_active_song_is_readable() {
        assert!(is_song_readable_by_choristers(&song(json!({})), &[], TODAY));
    }

    #[test]
    fn trashed_draft_archived_and_unpublished_songs_are_blocked() {
        for extra in [
            json!({"deleteAt": "2026-12-01T00:00:00.000Z"}),
            json!({"status": "rascunho"}),
            json!({"status": "arquivada"}),
            json!({"published": false}),
            json!({"status": "disponivel", "published": false}),
        ] {
            assert!(!is_song_readable_by_choristers(&song(extra.clone()), &[], TODAY), "{extra}");
        }
    }

    #[test]
    fn standalone_song_outside_its_period_is_blocked() {
        assert!(!is_song_readable_by_choristers(&song(json!({"activeFrom": "2027-01-01"})), &[], TODAY));
        assert!(!is_song_readable_by_choristers(&song(json!({"activeUntil": "2026-12-17"})), &[], TODAY));
        assert!(is_song_readable_by_choristers(&song(json!({"activeUntil": "2026-12-18"})), &[], TODAY));
    }

    #[test]
    fn available_song_is_always_readable() {
        assert!(is_song_readable_by_choristers(&song(json!({"status": "disponivel"})), &[], TODAY));
    }

    #[test]
    fn song_in_presentations_needs_an_active_presentation() {
        let s = song(json!({}));
        assert!(is_song_readable_by_choristers(&s, &[presentation(json!({}))], TODAY));
        assert!(!is_song_readable_by_choristers(&s, &[presentation(json!({"status": "preparacao"}))], TODAY));
        assert!(!is_song_readable_by_choristers(&s, &[presentation(json!({"published": false}))], TODAY));
        assert!(!is_song_readable_by_choristers(&s, &[presentation(json!({"activeFrom": "2027-01-01"}))], TODAY));
        // another choir's presentation is ignored
        assert!(is_song_readable_by_choristers(&s, &[presentation(json!({"choirId": "other", "status": "arquivada"}))], TODAY));
    }
}
