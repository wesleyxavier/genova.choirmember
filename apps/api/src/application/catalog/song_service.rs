use std::sync::Arc;

use super::ports::{PresentationRepository, SongRepository};
use super::{DataError, DataResult};
use crate::application::clock::Clock;
use crate::domain::catalog::access::{is_song_active_for_choristers, is_song_readable_by_choristers};
use crate::domain::catalog::dates::{is_valid_date, iso_millis, today_in_brasilia};
use crate::domain::catalog::patch::{optional_field, FieldInput, Patch};
use crate::domain::catalog::presentation::period_is_inverted;
use crate::domain::catalog::song::{normalize_title, Song};
use crate::domain::catalog::{client_id, resolve_choir_id};

const TITLE_REQUIRED: &str = "Song title is required";
const BAD_PERIOD_DATE: &str = "Active period dates must follow YYYY-MM-DD";
const INVERTED_PERIOD: &str = "activeUntil cannot be earlier than activeFrom";
const NOT_FOUND: &str = "Song not found";

#[derive(Debug, Clone)]
pub struct SongInput {
    pub id: Option<String>,
    pub choir_id: Option<String>,
    pub presentation_id: Option<String>,
    pub title: Option<String>,
    pub note: Patch<String>,
    pub published: Option<bool>,
    pub status: Option<String>,
    pub active_from: FieldInput,
    pub active_until: FieldInput,
}

impl Default for SongInput {
    fn default() -> Self {
        Self {
            id: None,
            choir_id: None,
            presentation_id: None,
            title: None,
            note: Patch::Keep,
            published: None,
            status: None,
            active_from: FieldInput::Absent,
            active_until: FieldInput::Absent,
        }
    }
}

/// Which songs the conductor asks for.
#[derive(Debug, Clone, Copy, Default)]
pub struct ConductorSongFilter {
    pub trash_only: bool,
    pub include_trash: bool,
}

pub struct SongService {
    songs: Arc<dyn SongRepository>,
    presentations: Arc<dyn PresentationRepository>,
    clock: Arc<dyn Clock>,
}

impl SongService {
    pub fn new(
        songs: Arc<dyn SongRepository>,
        presentations: Arc<dyn PresentationRepository>,
        clock: Arc<dyn Clock>,
    ) -> Self {
        Self { songs, presentations, clock }
    }

    /// Conductor view: all songs of the choir, newest first. By default the
    /// trash is left out.
    pub async fn list_for_conductor(&self, choir_id: &str, filter: ConductorSongFilter) -> DataResult<Vec<Song>> {
        let songs = self.songs.list_by_choir(choir_id).await?;
        Ok(songs
            .into_iter()
            .filter(|s| {
                if filter.trash_only {
                    s.is_trashed()
                } else {
                    filter.include_trash || !s.is_trashed()
                }
            })
            .collect())
    }

    /// Chorister view: readable songs (or only the active ones when
    /// `only_active`), with their active files only.
    pub async fn list_for_chorister(&self, choir_id: &str, only_active: bool) -> DataResult<Vec<Song>> {
        let (songs, presentations) = tokio::try_join!(
            self.songs.list_by_choir(choir_id),
            self.presentations.list_by_choir(choir_id)
        )?;
        let today = today_in_brasilia(self.clock.now());
        Ok(songs
            .into_iter()
            .filter(|s| {
                if only_active {
                    is_song_active_for_choristers(s, &presentations, &today)
                } else {
                    is_song_readable_by_choristers(s, &presentations, &today)
                }
            })
            .map(Song::with_active_files_only)
            .collect())
    }

    /// One song. A chorister only gets a readable song, with active files only.
    pub async fn get(&self, id: &str, conductor_view: bool) -> DataResult<Song> {
        let song = self
            .songs
            .find_by_id(id)
            .await?
            .ok_or_else(|| DataError::not_found(NOT_FOUND))?;
        if conductor_view {
            return Ok(song);
        }
        let presentations = self.presentations.list_by_choir(&song.choir_id).await?;
        let today = today_in_brasilia(self.clock.now());
        if is_song_readable_by_choristers(&song, &presentations, &today) {
            Ok(song.with_active_files_only())
        } else {
            Err(DataError::not_found(NOT_FOUND))
        }
    }

    /// Creates a song or, when `id` exists, updates its metadata. Files are
    /// never written here. Returns the song and `true` when created.
    pub async fn save(&self, input: SongInput) -> DataResult<(Song, bool)> {
        let title = input
            .title
            .clone()
            .map(|t| t.trim().to_string())
            .filter(|t| !t.is_empty())
            .ok_or_else(|| DataError::validation(TITLE_REQUIRED))?;

        let active_from = optional_field(input.active_from.clone(), is_valid_date)
            .map_err(|_| DataError::validation(BAD_PERIOD_DATE))?;
        let active_until = optional_field(input.active_until.clone(), is_valid_date)
            .map_err(|_| DataError::validation(BAD_PERIOD_DATE))?;
        if let (Patch::Set(from), Patch::Set(until)) = (&active_from, &active_until) {
            if period_is_inverted(Some(from), Some(until)) {
                return Err(DataError::validation(INVERTED_PERIOD));
            }
        }

        let now = iso_millis(self.clock.now());
        let title_norm = normalize_title(&title);

        if let Some(id) = client_id(input.id.clone()) {
            if let Some(existing) = self.songs.find_by_id(&id).await? {
                let next_from = active_from.apply(existing.active_from.clone());
                let next_until = active_until.apply(existing.active_until.clone());
                if period_is_inverted(next_from.as_deref(), next_until.as_deref()) {
                    return Err(DataError::validation(INVERTED_PERIOD));
                }
                self.ensure_title_is_free(&existing.choir_id, &title, &title_norm, &existing.id).await?;
                let updated = Song {
                    presentation_id: input.presentation_id.unwrap_or_else(|| existing.presentation_id.clone()),
                    title,
                    title_norm: Some(title_norm),
                    note: input.note.apply(existing.note.clone()),
                    published: input.published.unwrap_or(existing.published),
                    status: input.status.or_else(|| existing.status.clone()),
                    active_from: next_from,
                    active_until: next_until,
                    updated_at: now,
                    ..existing
                };
                self.songs.save_metadata(&updated).await?;
                let saved = self.songs.find_by_id(&updated.id).await?;
                return Ok((saved.unwrap_or(updated), false));
            }
        }

        let choir_id = resolve_choir_id(input.choir_id.as_deref());
        let id = client_id(input.id).unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
        self.ensure_title_is_free(&choir_id, &title, &title_norm, &id).await?;
        let created = Song {
            id,
            choir_id,
            presentation_id: input.presentation_id.unwrap_or_default(),
            title,
            title_norm: Some(title_norm),
            note: input.note.apply(None),
            published: input.published.unwrap_or(true),
            status: Some(input.status.unwrap_or_else(|| "ativa".to_string())),
            active_from: active_from.apply(None),
            active_until: active_until.apply(None),
            delete_at: None,
            updated_at: now.clone(),
            created_at: now,
            files: Vec::new(),
        };
        self.songs.save(&created).await?;
        Ok((created, true))
    }

    async fn ensure_title_is_free(&self, choir_id: &str, title: &str, title_norm: &str, id: &str) -> DataResult<()> {
        if self.songs.title_taken(choir_id, title_norm, id).await? {
            return Err(DataError::conflict(format!(
                "A song with title \"{title}\" already exists in the library."
            )));
        }
        Ok(())
    }

    /// Soft delete: the song goes to the trash for 30 days.
    pub async fn trash(&self, id: &str) -> DataResult<Song> {
        let existing = self
            .songs
            .find_by_id(id)
            .await?
            .ok_or_else(|| DataError::not_found(NOT_FOUND))?;
        let now = self.clock.now();
        let delete_at = Song::trash_deadline(now);
        let updated_at = iso_millis(now);
        if !self.songs.mark_deleted(id, &delete_at, &updated_at).await? {
            return Err(DataError::not_found(NOT_FOUND));
        }
        Ok(Song { delete_at: Some(delete_at), updated_at, ..existing })
    }

    pub async fn restore(&self, id: &str) -> DataResult<Song> {
        let existing = self
            .songs
            .find_by_id(id)
            .await?
            .ok_or_else(|| DataError::not_found(NOT_FOUND))?;
        let updated_at = iso_millis(self.clock.now());
        if !self.songs.clear_deleted(id, &updated_at).await? {
            return Err(DataError::not_found(NOT_FOUND));
        }
        Ok(Song { delete_at: None, updated_at, ..existing })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::clock::FakeClock;
    use crate::domain::catalog::presentation::{Presentation, PresentationSongRef};
    use crate::infrastructure::memory_catalog::{InMemoryPresentationRepository, InMemorySongRepository};
    use serde_json::{json, Number};
    use time::{Duration, OffsetDateTime};

    struct Fixture {
        svc: SongService,
        clock: FakeClock,
        songs: Arc<InMemorySongRepository>,
        presentations: Arc<InMemoryPresentationRepository>,
    }

    fn fixture() -> Fixture {
        let clock = FakeClock::new(OffsetDateTime::from_unix_timestamp(1_800_000_000).unwrap());
        let songs = Arc::new(InMemorySongRepository::default());
        let presentations = Arc::new(InMemoryPresentationRepository::default());
        let svc = SongService::new(songs.clone(), presentations.clone(), Arc::new(clock.clone()));
        Fixture { svc, clock, songs, presentations }
    }

    fn titled(title: &str) -> SongInput {
        SongInput { title: Some(title.into()), ..Default::default() }
    }

    #[tokio::test]
    async fn creation_applies_the_legacy_defaults() {
        let f = fixture();
        let (song, created) = f.svc.save(titled("  Amazing Grace ")).await.unwrap();
        assert!(created);
        assert_eq!(song.title, "Amazing Grace");
        assert_eq!(song.title_norm.as_deref(), Some("amazing grace"));
        assert_eq!(song.presentation_id, "");
        assert!(song.published);
        assert_eq!(song.status.as_deref(), Some("ativa"));
        assert_eq!(song.delete_at, None);
        assert!(song.files.is_empty());
        assert_eq!(song.created_at, "2027-01-15T08:00:00.000Z");
    }

    #[tokio::test]
    async fn title_is_required() {
        let f = fixture();
        for input in [SongInput::default(), titled("   ")] {
            assert!(matches!(f.svc.save(input).await.unwrap_err(), DataError::Validation(m) if m == TITLE_REQUIRED));
        }
    }

    #[tokio::test]
    async fn period_validation() {
        let f = fixture();
        let mut input = titled("A");
        input.active_from = FieldInput::Text("2026-1-1".into());
        assert!(matches!(f.svc.save(input).await.unwrap_err(), DataError::Validation(m) if m == BAD_PERIOD_DATE));
        let mut input = titled("A");
        input.active_from = FieldInput::Text("2026-02-02".into());
        input.active_until = FieldInput::Text("2026-02-01".into());
        assert!(matches!(f.svc.save(input).await.unwrap_err(), DataError::Validation(m) if m == INVERTED_PERIOD));
    }

    #[tokio::test]
    async fn duplicate_title_ignores_case_accents_and_spaces() {
        let f = fixture();
        f.svc.save(titled("Ação de Graças")).await.unwrap();
        let err = f.svc.save(titled("  acao  de gracas ")).await.unwrap_err();
        assert!(matches!(err, DataError::Conflict(m) if m == "A song with title \"acao  de gracas\" already exists in the library."));
    }

    #[tokio::test]
    async fn trashed_song_does_not_block_its_title_and_other_choirs_are_separate() {
        let f = fixture();
        let (a, _) = f.svc.save(titled("Same")).await.unwrap();
        f.svc.trash(&a.id).await.unwrap();
        f.svc.save(titled("Same")).await.unwrap();
        let mut other = titled("Same");
        other.choir_id = Some("other".into());
        f.svc.save(other).await.unwrap();
    }

    #[tokio::test]
    async fn update_by_id_keeps_files_and_unspecified_fields() {
        let f = fixture();
        let mut seeded: Song = serde_json::from_value(json!({
            "id": "s1", "choirId": "default", "title": "Old", "published": true, "status": "ativa", "note": "n",
            "files": [{"id": "f1", "type": "pdf", "sizeBytes": 3, "active": true}]
        }))
        .unwrap();
        seeded.created_at = "2026-01-01T00:00:00.000Z".into();
        f.songs.insert(seeded);

        let mut input = titled("New");
        input.id = Some("s1".into());
        input.published = Some(false);
        f.clock.advance(Duration::minutes(1));
        let (song, created) = f.svc.save(input).await.unwrap();
        assert!(!created);
        assert_eq!(song.title, "New");
        assert!(!song.published);
        assert_eq!(song.note.as_deref(), Some("n"));
        assert_eq!(song.status.as_deref(), Some("ativa"));
        assert_eq!(song.files.len(), 1, "files are written only by the upload route");
        assert_eq!(song.created_at, "2026-01-01T00:00:00.000Z");
        assert_eq!(song.updated_at, "2027-01-15T08:01:00.000Z");
    }

    #[tokio::test]
    async fn update_can_clear_the_note_and_dates() {
        let f = fixture();
        let mut input = titled("A");
        input.id = Some("s1".into());
        input.note = Patch::Set("hello".into());
        input.active_from = FieldInput::Text("2026-02-01".into());
        f.svc.save(input).await.unwrap();
        let mut update = titled("A");
        update.id = Some("s1".into());
        update.note = Patch::Clear;
        update.active_from = FieldInput::Null;
        let (song, _) = f.svc.save(update).await.unwrap();
        assert_eq!(song.note, None);
        assert_eq!(song.active_from, None);
    }

    #[tokio::test]
    async fn update_rechecks_the_title_against_other_songs() {
        let f = fixture();
        f.svc.save(titled("One")).await.unwrap();
        let (two, _) = f.svc.save(titled("Two")).await.unwrap();
        let mut input = titled("one");
        input.id = Some(two.id.clone());
        assert!(matches!(f.svc.save(input).await.unwrap_err(), DataError::Conflict(_)));
        let mut same = titled("Two");
        same.id = Some(two.id);
        f.svc.save(same).await.unwrap();
    }

    #[tokio::test]
    async fn trash_and_restore_follow_the_thirty_day_rule() {
        let f = fixture();
        let (song, _) = f.svc.save(titled("A")).await.unwrap();
        let trashed = f.svc.trash(&song.id).await.unwrap();
        assert_eq!(trashed.delete_at.as_deref(), Some("2027-02-14T08:00:00.000Z"));
        assert!(f.svc.list_for_conductor("default", ConductorSongFilter::default()).await.unwrap().is_empty());
        let only_trash = ConductorSongFilter { trash_only: true, include_trash: false };
        assert_eq!(f.svc.list_for_conductor("default", only_trash).await.unwrap().len(), 1);
        let with_trash = ConductorSongFilter { trash_only: false, include_trash: true };
        assert_eq!(f.svc.list_for_conductor("default", with_trash).await.unwrap().len(), 1);

        let restored = f.svc.restore(&song.id).await.unwrap();
        assert_eq!(restored.delete_at, None);
        assert_eq!(f.svc.list_for_conductor("default", ConductorSongFilter::default()).await.unwrap().len(), 1);
    }

    #[tokio::test]
    async fn trash_and_restore_of_unknown_song_are_not_found() {
        let f = fixture();
        assert!(matches!(f.svc.trash("nope").await.unwrap_err(), DataError::NotFound(m) if m == NOT_FOUND));
        assert!(matches!(f.svc.restore("nope").await.unwrap_err(), DataError::NotFound(_)));
        assert!(matches!(f.svc.get("nope", true).await.unwrap_err(), DataError::NotFound(_)));
    }

    #[tokio::test]
    async fn conductor_list_is_newest_first() {
        let f = fixture();
        f.svc.save(titled("First")).await.unwrap();
        f.clock.advance(Duration::minutes(1));
        f.svc.save(titled("Second")).await.unwrap();
        let titles: Vec<_> = f
            .svc
            .list_for_conductor("default", ConductorSongFilter::default())
            .await
            .unwrap()
            .into_iter()
            .map(|s| s.title)
            .collect();
        assert_eq!(titles, ["Second", "First"]);
    }

    #[tokio::test]
    async fn chorister_sees_readable_songs_with_active_files_only() {
        let f = fixture();
        f.songs.insert(
            serde_json::from_value(json!({
                "id": "vis", "choirId": "default", "title": "Visible", "status": "ativa", "published": true,
                "files": [
                    {"id": "a", "type": "pdf", "sizeBytes": 1, "active": true},
                    {"id": "b", "type": "pdf", "sizeBytes": 1, "active": false}
                ]
            }))
            .unwrap(),
        );
        f.songs.insert(serde_json::from_value(json!({"id": "dr", "choirId": "default", "title": "Draft", "status": "rascunho"})).unwrap());
        f.songs.insert(serde_json::from_value(json!({"id": "av", "choirId": "default", "title": "Avail", "status": "disponivel"})).unwrap());

        let readable = f.svc.list_for_chorister("default", false).await.unwrap();
        let mut ids: Vec<_> = readable.iter().map(|s| s.id.as_str()).collect();
        ids.sort();
        assert_eq!(ids, ["av", "vis"]);
        let visible = readable.iter().find(|s| s.id == "vis").unwrap();
        assert_eq!(visible.files.len(), 1);

        let only_active = f.svc.list_for_chorister("default", true).await.unwrap();
        assert_eq!(only_active.iter().map(|s| s.id.as_str()).collect::<Vec<_>>(), ["vis"]);
    }

    #[tokio::test]
    async fn chorister_cannot_read_a_song_that_is_not_visible() {
        let f = fixture();
        f.songs.insert(serde_json::from_value(json!({"id": "dr", "choirId": "default", "title": "Draft", "status": "rascunho"})).unwrap());
        assert!(matches!(f.svc.get("dr", false).await.unwrap_err(), DataError::NotFound(_)));
        assert_eq!(f.svc.get("dr", true).await.unwrap().id, "dr");
    }

    #[tokio::test]
    async fn song_in_a_hidden_presentation_is_hidden_from_choristers() {
        let f = fixture();
        f.songs.insert(serde_json::from_value(json!({"id": "s", "choirId": "default", "title": "S", "status": "ativa"})).unwrap());
        f.presentations.insert(Presentation {
            id: "p".into(),
            choir_id: "default".into(),
            name: "P".into(),
            status: "preparacao".into(),
            order: Number::from(1),
            drive_url: None,
            published: Some(true),
            songs: Some(vec![PresentationSongRef { song_id: "s".into(), order: Number::from(1), note: None }]),
            date: None,
            dates: vec![],
            time: None,
            active_from: None,
            active_until: None,
        });
        assert!(f.svc.list_for_chorister("default", false).await.unwrap().is_empty());
        assert_eq!(
            f.svc.list_for_conductor("default", ConductorSongFilter::default()).await.unwrap().len(),
            1
        );
    }
}
