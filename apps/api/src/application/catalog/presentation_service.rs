use std::collections::HashSet;
use std::sync::Arc;

use serde_json::Number;

use super::ports::{PresentationRepository, SongRepository};
use super::{DataError, DataResult};
use crate::application::clock::Clock;
use crate::domain::catalog::access::{is_presentation_active, is_song_readable_by_choristers};
use crate::domain::catalog::dates::{is_valid_date, is_valid_time, today_in_brasilia};
use crate::domain::catalog::patch::{optional_field, parse_dates, DatesInput, FieldInput, Patch};
use crate::domain::catalog::presentation::{period_is_inverted, Presentation, PresentationSongRef};
use crate::domain::catalog::{client_id, resolve_choir_id};

const NAME_REQUIRED: &str = "Presentation name is required";
const BAD_DATE_OR_TIME: &str = "Dates must be YYYY-MM-DD and time must be HH:mm";
const NEEDS_A_DATE: &str = "Presentation requires at least one valid YYYY-MM-DD date";
const INVERTED_PERIOD: &str = "activeUntil cannot be earlier than activeFrom";

#[derive(Debug, Clone)]
pub struct PresentationInput {
    pub id: Option<String>,
    pub choir_id: Option<String>,
    pub name: Option<String>,
    pub status: Option<String>,
    pub order: Option<Number>,
    pub drive_url: Patch<String>,
    pub published: Option<bool>,
    pub songs: Option<Vec<PresentationSongRef>>,
    pub date: FieldInput,
    pub dates: DatesInput,
    pub time: FieldInput,
    pub active_from: FieldInput,
    pub active_until: FieldInput,
}

impl Default for PresentationInput {
    fn default() -> Self {
        Self {
            id: None,
            choir_id: None,
            name: None,
            status: None,
            order: None,
            drive_url: Patch::Keep,
            published: None,
            songs: None,
            date: FieldInput::Absent,
            dates: DatesInput::Absent,
            time: FieldInput::Absent,
            active_from: FieldInput::Absent,
            active_until: FieldInput::Absent,
        }
    }
}

pub struct PresentationService {
    presentations: Arc<dyn PresentationRepository>,
    songs: Arc<dyn SongRepository>,
    clock: Arc<dyn Clock>,
}

impl PresentationService {
    pub fn new(
        presentations: Arc<dyn PresentationRepository>,
        songs: Arc<dyn SongRepository>,
        clock: Arc<dyn Clock>,
    ) -> Self {
        Self { presentations, songs, clock }
    }

    /// The conductor sees everything. A chorister sees published presentations
    /// that are inside their period, with only the songs a chorister can read.
    pub async fn list(&self, choir_id: &str, conductor_view: bool) -> DataResult<Vec<Presentation>> {
        let all = self.presentations.list_by_choir(choir_id).await?;
        if conductor_view {
            return Ok(all);
        }
        let today = today_in_brasilia(self.clock.now());
        let visible: Vec<Presentation> = all
            .into_iter()
            .filter(|p| p.published != Some(false) && p.status != "preparacao")
            .filter(|p| is_presentation_active(p, &today))
            .collect();

        let songs = self.songs.list_by_choir(choir_id).await?;
        let readable: HashSet<String> = songs
            .iter()
            .filter(|s| is_song_readable_by_choristers(s, &visible, &today))
            .map(|s| s.id.clone())
            .collect();

        Ok(visible
            .into_iter()
            .map(|mut p| {
                if let Some(refs) = p.songs.take() {
                    p.songs = Some(refs.into_iter().filter(|r| readable.contains(&r.song_id)).collect());
                }
                p
            })
            .collect())
    }

    /// Creates or, when `id` exists, updates. Returns the presentation and `true` when created.
    pub async fn save(&self, input: PresentationInput) -> DataResult<(Presentation, bool)> {
        let name = input
            .name
            .clone()
            .filter(|n| !n.trim().is_empty())
            .ok_or_else(|| DataError::validation(NAME_REQUIRED))?;

        let bad_field = || DataError::validation(BAD_DATE_OR_TIME);
        let date = optional_field(input.date.clone(), is_valid_date).map_err(|_| bad_field())?;
        let time = optional_field(input.time.clone(), is_valid_time).map_err(|_| bad_field())?;
        let active_from = optional_field(input.active_from.clone(), is_valid_date).map_err(|_| bad_field())?;
        let active_until = optional_field(input.active_until.clone(), is_valid_date).map_err(|_| bad_field())?;
        let parsed_dates =
            parse_dates(input.dates.clone(), &date).map_err(|_| DataError::validation(NEEDS_A_DATE))?;

        if let Some(id) = client_id(input.id.clone()) {
            if let Some(existing) = self.presentations.find_by_id(&id).await? {
                let next_dates = parsed_dates.unwrap_or_else(|| existing.effective_dates());
                let next_from = active_from.apply(existing.active_from.clone());
                let next_until = active_until.apply(existing.active_until.clone());
                if period_is_inverted(next_from.as_deref(), next_until.as_deref()) {
                    return Err(DataError::validation(INVERTED_PERIOD));
                }
                let updated = Presentation {
                    name: name.trim().to_string(),
                    status: input.status.unwrap_or_else(|| existing.status.clone()),
                    order: input.order.unwrap_or_else(|| existing.order.clone()),
                    drive_url: input.drive_url.apply(existing.drive_url.clone()),
                    published: input.published.or(existing.published),
                    songs: input.songs.or_else(|| existing.songs.clone()),
                    date: next_dates.first().cloned(),
                    dates: next_dates,
                    time: time.apply(existing.time.clone()),
                    active_from: next_from,
                    active_until: next_until,
                    ..existing
                };
                self.presentations.save(&updated).await?;
                return Ok((updated, false));
            }
        }

        let from = active_from.apply(None);
        let until = active_until.apply(None);
        if period_is_inverted(from.as_deref(), until.as_deref()) {
            return Err(DataError::validation(INVERTED_PERIOD));
        }
        let dates = parsed_dates.unwrap_or_default();
        let created = Presentation {
            id: client_id(input.id).unwrap_or_else(|| uuid::Uuid::new_v4().to_string()),
            choir_id: resolve_choir_id(input.choir_id.as_deref()),
            name: name.trim().to_string(),
            status: input.status.unwrap_or_else(|| "current".to_string()),
            order: input.order.unwrap_or_else(|| Number::from(1)),
            drive_url: input.drive_url.apply(None),
            published: Some(input.published.unwrap_or(false)),
            songs: Some(input.songs.unwrap_or_default()),
            date: dates.first().cloned(),
            dates,
            time: time.apply(None),
            active_from: from,
            active_until: until,
        };
        self.presentations.save(&created).await?;
        Ok((created, true))
    }

    /// Idempotent: `false` when the presentation did not exist.
    pub async fn delete(&self, id: &str) -> DataResult<bool> {
        Ok(self.presentations.delete(id).await?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::clock::FakeClock;
    use crate::domain::catalog::song::Song;
    use crate::infrastructure::memory_catalog::{InMemoryPresentationRepository, InMemorySongRepository};
    use serde_json::json;
    use time::OffsetDateTime;

    struct Fixture {
        svc: PresentationService,
        songs: Arc<InMemorySongRepository>,
    }

    fn fixture() -> Fixture {
        // 2027-01-15 in Brasilia
        let clock = FakeClock::new(OffsetDateTime::from_unix_timestamp(1_800_000_000).unwrap());
        let songs = Arc::new(InMemorySongRepository::default());
        let svc = PresentationService::new(
            Arc::new(InMemoryPresentationRepository::default()),
            songs.clone(),
            Arc::new(clock),
        );
        Fixture { svc, songs }
    }

    fn named(name: &str) -> PresentationInput {
        PresentationInput { name: Some(name.into()), ..Default::default() }
    }

    fn song(id: &str, status: &str) -> Song {
        serde_json::from_value(json!({"id": id, "choirId": "default", "title": id, "status": status, "published": true}))
            .unwrap()
    }

    fn song_ref(id: &str) -> PresentationSongRef {
        PresentationSongRef { song_id: id.into(), order: Number::from(1), note: None }
    }

    #[tokio::test]
    async fn creation_applies_the_legacy_defaults() {
        let f = fixture();
        let (p, created) = f.svc.save(named("  Sunday  ")).await.unwrap();
        assert!(created);
        assert_eq!(p.name, "Sunday");
        assert_eq!(p.status, "current");
        assert_eq!(p.order, Number::from(1));
        assert_eq!(p.published, Some(false));
        assert_eq!(p.songs, Some(vec![]));
        assert!(p.dates.is_empty() && p.date.is_none() && p.time.is_none());
        assert_eq!(p.choir_id, "default");
    }

    #[tokio::test]
    async fn client_id_is_accepted_on_creation_and_then_updates() {
        let f = fixture();
        let mut input = named("A");
        input.id = Some("my-id".into());
        let (p, created) = f.svc.save(input.clone()).await.unwrap();
        assert!(created);
        assert_eq!(p.id, "my-id");
        input.name = Some("B".into());
        let (p, created) = f.svc.save(input).await.unwrap();
        assert!(!created);
        assert_eq!(p.name, "B");
        assert_eq!(f.svc.list("default", true).await.unwrap().len(), 1);
    }

    #[tokio::test]
    async fn name_is_required() {
        let f = fixture();
        for input in [PresentationInput::default(), named("   ")] {
            let err = f.svc.save(input).await.unwrap_err();
            assert!(matches!(err, DataError::Validation(m) if m == NAME_REQUIRED));
        }
    }

    #[tokio::test]
    async fn bad_date_time_and_dates_are_rejected_with_the_right_message() {
        let f = fixture();
        let mut input = named("A");
        input.time = FieldInput::Text("25:00".into());
        assert!(matches!(f.svc.save(input).await.unwrap_err(), DataError::Validation(m) if m == BAD_DATE_OR_TIME));
        let mut input = named("A");
        input.active_from = FieldInput::Invalid;
        assert!(matches!(f.svc.save(input).await.unwrap_err(), DataError::Validation(m) if m == BAD_DATE_OR_TIME));
        let mut input = named("A");
        input.dates = DatesInput::List(vec![]);
        assert!(matches!(f.svc.save(input).await.unwrap_err(), DataError::Validation(m) if m == NEEDS_A_DATE));
        let mut input = named("A");
        input.active_from = FieldInput::Text("2026-05-02".into());
        input.active_until = FieldInput::Text("2026-05-01".into());
        assert!(matches!(f.svc.save(input).await.unwrap_err(), DataError::Validation(m) if m == INVERTED_PERIOD));
    }

    #[tokio::test]
    async fn dates_mirror_the_first_entry_into_date() {
        let f = fixture();
        let mut input = named("A");
        input.dates = DatesInput::List(vec!["2026-05-09".into(), "2026-05-02".into()]);
        let (p, _) = f.svc.save(input).await.unwrap();
        assert_eq!(p.dates, vec!["2026-05-02".to_string(), "2026-05-09".to_string()]);
        assert_eq!(p.date.as_deref(), Some("2026-05-02"));
    }

    #[tokio::test]
    async fn update_keeps_absent_fields_and_clears_null_ones() {
        let f = fixture();
        let mut input = named("A");
        input.id = Some("p1".into());
        input.dates = DatesInput::List(vec!["2026-05-02".into()]);
        input.time = FieldInput::Text("19:30".into());
        input.drive_url = Patch::Set("http://x".into());
        input.published = Some(true);
        f.svc.save(input).await.unwrap();

        let mut update = named("A2");
        update.id = Some("p1".into());
        let (p, created) = f.svc.save(update).await.unwrap();
        assert!(!created);
        assert_eq!(p.name, "A2");
        assert_eq!(p.dates, vec!["2026-05-02".to_string()]);
        assert_eq!(p.time.as_deref(), Some("19:30"));
        assert_eq!(p.drive_url.as_deref(), Some("http://x"));
        assert_eq!(p.published, Some(true));

        let mut clear = named("A2");
        clear.id = Some("p1".into());
        clear.time = FieldInput::Null;
        clear.drive_url = Patch::Clear;
        clear.date = FieldInput::Null;
        let (p, _) = f.svc.save(clear).await.unwrap();
        assert_eq!(p.time, None);
        assert_eq!(p.drive_url, None);
        assert!(p.dates.is_empty(), "date:null clears the dates");
    }

    #[tokio::test]
    async fn update_checks_the_period_against_the_stored_one() {
        let f = fixture();
        let mut input = named("A");
        input.id = Some("p1".into());
        input.active_from = FieldInput::Text("2026-05-10".into());
        f.svc.save(input).await.unwrap();
        let mut update = named("A");
        update.id = Some("p1".into());
        update.active_until = FieldInput::Text("2026-05-01".into());
        assert!(matches!(f.svc.save(update).await.unwrap_err(), DataError::Validation(m) if m == INVERTED_PERIOD));
    }

    #[tokio::test]
    async fn chorister_view_filters_presentations_and_songs() {
        let f = fixture();
        f.songs.insert(song("ok", "ativa"));
        f.songs.insert(song("draft", "rascunho"));
        let mut trashed = song("trashed", "ativa");
        trashed.delete_at = Some("2027-02-01T00:00:00.000Z".into());
        f.songs.insert(trashed);

        let mut visible = named("Visible");
        visible.published = Some(true);
        visible.status = Some("publicada".into());
        visible.songs = Some(vec![song_ref("ok"), song_ref("draft"), song_ref("trashed"), song_ref("ghost")]);
        f.svc.save(visible).await.unwrap();

        for (name, published, status, until) in [
            ("Unpublished", Some(false), "publicada", None),
            ("Preparation", Some(true), "preparacao", None),
            ("Archived", Some(true), "arquivada", None),
            ("Expired", Some(true), "publicada", Some("2027-01-01")),
        ] {
            let mut p = named(name);
            p.published = published;
            p.status = Some(status.into());
            if let Some(until) = until {
                p.active_until = FieldInput::Text(until.into());
            }
            f.svc.save(p).await.unwrap();
        }

        assert_eq!(f.svc.list("default", true).await.unwrap().len(), 5);
        let chorister = f.svc.list("default", false).await.unwrap();
        assert_eq!(chorister.len(), 1);
        assert_eq!(chorister[0].name, "Visible");
        let ids: Vec<_> = chorister[0].songs.as_ref().unwrap().iter().map(|r| r.song_id.as_str()).collect();
        assert_eq!(ids, ["ok"]);
    }

    #[tokio::test]
    async fn list_is_sorted_by_order() {
        let f = fixture();
        for (name, order) in [("B", 2), ("A", 1), ("C", 3)] {
            let mut p = named(name);
            p.order = Some(Number::from(order));
            f.svc.save(p).await.unwrap();
        }
        let names: Vec<_> = f.svc.list("default", true).await.unwrap().into_iter().map(|p| p.name).collect();
        assert_eq!(names, ["A", "B", "C"]);
    }

    #[tokio::test]
    async fn delete_is_idempotent() {
        let f = fixture();
        let (p, _) = f.svc.save(named("A")).await.unwrap();
        assert!(f.svc.delete(&p.id).await.unwrap());
        assert!(!f.svc.delete(&p.id).await.unwrap());
    }
}
