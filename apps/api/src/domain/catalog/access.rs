//! What a chorister may see. Port of the legacy `chorister-access.service.ts`.

use super::presentation::Presentation;
use super::song::Song;

/// Inclusive calendar window (`from <= today <= until`).
pub fn is_within_active_period(from: Option<&str>, until: Option<&str>, today: &str) -> bool {
    if from.is_some_and(|f| !f.is_empty() && today < f) {
        return false;
    }
    if until.is_some_and(|u| !u.is_empty() && today > u) {
        return false;
    }
    true
}

/// Published, not in preparation, not archived and inside its optional period.
pub fn is_presentation_active(presentation: &Presentation, today: &str) -> bool {
    presentation.published != Some(false)
        && presentation.status != "preparacao"
        && presentation.status != "arquivada"
        && is_within_active_period(
            presentation.active_from.as_deref(),
            presentation.active_until.as_deref(),
            today,
        )
}

fn contains_song(presentation: &Presentation, song: &Song) -> bool {
    presentation.id == song.presentation_id
        || presentation
            .songs
            .iter()
            .flatten()
            .any(|reference| reference.song_id == song.id)
}

fn is_song_visible_base(song: &Song) -> bool {
    !song.is_trashed()
        && song.published
        && song.status.as_deref() != Some("rascunho")
        && song.status.as_deref() != Some("arquivada")
}

/// Active songs are queued for offline download.
pub fn is_song_active_for_choristers(song: &Song, presentations: &[Presentation], today: &str) -> bool {
    if !is_song_visible_base(song) {
        return false;
    }
    let containing: Vec<&Presentation> = presentations
        .iter()
        .filter(|p| p.choir_id == song.choir_id && contains_song(p, song))
        .collect();

    if song.status.as_deref() == Some("disponivel") {
        return containing.iter().any(|p| is_presentation_active(p, today));
    }
    if !containing.is_empty() {
        return containing.iter().any(|p| is_presentation_active(p, today));
    }
    is_within_active_period(song.active_from.as_deref(), song.active_until.as_deref(), today)
}

/// Readable songs are the active ones plus the `disponivel` ones.
pub fn is_song_readable_by_choristers(song: &Song, presentations: &[Presentation], today: &str) -> bool {
    if !is_song_visible_base(song) {
        return false;
    }
    if song.status.as_deref() == Some("disponivel") {
        return true;
    }
    is_song_active_for_choristers(song, presentations, today)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::catalog::presentation::PresentationSongRef;
    use serde_json::Number;

    const TODAY: &str = "2026-06-10";

    fn song(id: &str) -> Song {
        Song {
            id: id.into(),
            choir_id: "default".into(),
            presentation_id: String::new(),
            title: id.into(),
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

    fn presentation(id: &str, song_ids: &[&str]) -> Presentation {
        Presentation {
            id: id.into(),
            choir_id: "default".into(),
            name: id.into(),
            status: "publicada".into(),
            order: Number::from(1),
            drive_url: None,
            published: Some(true),
            songs: Some(
                song_ids
                    .iter()
                    .map(|s| PresentationSongRef { song_id: s.to_string(), order: Number::from(1), note: None })
                    .collect(),
            ),
            date: None,
            dates: vec![],
            time: None,
            active_from: None,
            active_until: None,
        }
    }

    #[test]
    fn period_is_inclusive() {
        assert!(is_within_active_period(Some("2026-06-10"), Some("2026-06-10"), TODAY));
        assert!(!is_within_active_period(Some("2026-06-11"), None, TODAY));
        assert!(!is_within_active_period(None, Some("2026-06-09"), TODAY));
        assert!(is_within_active_period(None, None, TODAY));
    }

    #[test]
    fn presentation_visibility() {
        let mut p = presentation("p", &[]);
        assert!(is_presentation_active(&p, TODAY));
        p.published = Some(false);
        assert!(!is_presentation_active(&p, TODAY));
        p.published = None;
        assert!(is_presentation_active(&p, TODAY), "published absent counts as visible");
        p.status = "preparacao".into();
        assert!(!is_presentation_active(&p, TODAY));
        p.status = "arquivada".into();
        assert!(!is_presentation_active(&p, TODAY));
        p.status = "publicada".into();
        p.active_until = Some("2026-06-01".into());
        assert!(!is_presentation_active(&p, TODAY));
    }

    #[test]
    fn trashed_draft_archived_and_unpublished_songs_are_hidden() {
        let mut s = song("a");
        assert!(is_song_readable_by_choristers(&s, &[], TODAY));
        s.delete_at = Some("2026-07-01T00:00:00.000Z".into());
        assert!(!is_song_readable_by_choristers(&s, &[], TODAY));
        for status in ["rascunho", "arquivada"] {
            let mut s = song("b");
            s.status = Some(status.into());
            assert!(!is_song_readable_by_choristers(&s, &[], TODAY), "{status}");
        }
        let mut s = song("c");
        s.published = false;
        assert!(!is_song_readable_by_choristers(&s, &[], TODAY));
    }

    #[test]
    fn standalone_song_follows_its_own_period() {
        let mut s = song("a");
        s.active_until = Some("2026-06-01".into());
        assert!(!is_song_active_for_choristers(&s, &[], TODAY));
        s.active_until = None;
        s.active_from = Some("2026-06-10".into());
        assert!(is_song_active_for_choristers(&s, &[], TODAY));
    }

    #[test]
    fn song_in_a_presentation_follows_the_presentation() {
        let s = song("a");
        let mut p = presentation("p", &["a"]);
        assert!(is_song_active_for_choristers(&s, &[p.clone()], TODAY));
        p.status = "preparacao".into();
        assert!(!is_song_active_for_choristers(&s, &[p], TODAY));
    }

    #[test]
    fn link_by_presentation_id_counts_too() {
        let mut s = song("a");
        s.presentation_id = "p".into();
        let mut p = presentation("p", &[]);
        p.published = Some(false);
        assert!(!is_song_active_for_choristers(&s, &[p], TODAY));
    }

    #[test]
    fn available_song_is_readable_but_only_active_inside_a_presentation() {
        let mut s = song("a");
        s.status = Some("disponivel".into());
        assert!(is_song_readable_by_choristers(&s, &[], TODAY));
        assert!(!is_song_active_for_choristers(&s, &[], TODAY));
        let p = presentation("p", &["a"]);
        assert!(is_song_active_for_choristers(&s, &[p], TODAY));
    }
}
