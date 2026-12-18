use std::sync::Arc;

use super::ports::{ChoirRepository, SongRepository};
use super::{DataError, DataResult};
use crate::domain::catalog::choir::{apply_patch, removed_voice_ids, Choir, ChoirPatch};

pub const VOICE_IN_USE_MESSAGE: &str =
    "Cannot delete a voice that has linked files in songs. Deactivate it instead (active: false).";

pub struct ChoirService {
    choirs: Arc<dyn ChoirRepository>,
    songs: Arc<dyn SongRepository>,
}

impl ChoirService {
    pub fn new(choirs: Arc<dyn ChoirRepository>, songs: Arc<dyn SongRepository>) -> Self {
        Self { choirs, songs }
    }

    /// The stored choir, or a new default one (saved on first read).
    pub async fn get_or_create(&self, choir_id: &str) -> DataResult<Choir> {
        if let Some(choir) = self.choirs.find_by_id(choir_id).await? {
            return Ok(choir.with_voices_filled());
        }
        let choir = Choir::new_default(choir_id);
        self.choirs.save(&choir).await?;
        Ok(choir)
    }

    /// Partial update. Removing a voice that songs still use gives `409`.
    pub async fn update_profile(&self, choir_id: &str, patch: ChoirPatch) -> DataResult<Choir> {
        let current = self.get_or_create(choir_id).await?;
        let updated = apply_patch(&current, patch);
        let removed = removed_voice_ids(&current.voices, &updated.voices);
        if !removed.is_empty() && self.songs.voices_in_use(&updated.id, &removed).await? {
            return Err(DataError::conflict(VOICE_IN_USE_MESSAGE));
        }
        self.choirs.save(&updated).await?;
        Ok(updated)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::catalog::song::Song;
    use crate::infrastructure::memory_catalog::{InMemoryChoirRepository, InMemorySongRepository};
    use serde_json::json;

    fn service() -> (ChoirService, Arc<InMemorySongRepository>) {
        let songs = Arc::new(InMemorySongRepository::default());
        (ChoirService::new(Arc::new(InMemoryChoirRepository::default()), songs.clone()), songs)
    }

    fn song_with_voice(voice: &str) -> Song {
        serde_json::from_value(json!({
            "id": "s1", "choirId": "default", "title": "T",
            "files": [{"id": "f", "type": "audio", "sizeBytes": 1, "voiceId": voice, "active": true}]
        }))
        .unwrap()
    }

    #[tokio::test]
    async fn first_read_creates_the_default_choir() {
        let (svc, _) = service();
        let choir = svc.get_or_create("default").await.unwrap();
        assert_eq!(choir.name, "Coral");
        assert_eq!(choir.voices.len(), 4);
        let again = svc.get_or_create("default").await.unwrap();
        assert_eq!(again, choir);
    }

    #[tokio::test]
    async fn profile_update_is_partial() {
        let (svc, _) = service();
        let updated = svc
            .update_profile("default", ChoirPatch { name: Some("IPB".into()), ..Default::default() })
            .await
            .unwrap();
        assert_eq!(updated.name, "IPB");
        let read = svc.get_or_create("default").await.unwrap();
        assert_eq!(read.name, "IPB");
        assert_eq!(read.voices.len(), 4);
    }

    #[tokio::test]
    async fn removing_a_voice_used_by_a_song_is_a_conflict() {
        let (svc, songs) = service();
        songs.insert(song_with_voice("tenor"));
        let current = svc.get_or_create("default").await.unwrap();
        let without_tenor = current.voices.iter().filter(|v| v.id != "tenor").cloned().collect();
        let err = svc
            .update_profile("default", ChoirPatch { voices: Some(without_tenor), ..Default::default() })
            .await
            .unwrap_err();
        assert!(matches!(err, DataError::Conflict(m) if m == VOICE_IN_USE_MESSAGE));
    }

    #[tokio::test]
    async fn removing_an_unused_voice_works_and_deactivating_always_works() {
        let (svc, songs) = service();
        songs.insert(song_with_voice("tenor"));
        let current = svc.get_or_create("default").await.unwrap();
        let without_baixo: Vec<_> = current.voices.iter().filter(|v| v.id != "baixo").cloned().collect();
        let updated = svc
            .update_profile("default", ChoirPatch { voices: Some(without_baixo), ..Default::default() })
            .await
            .unwrap();
        assert_eq!(updated.voices.len(), 3);
        let mut deactivated = updated.voices.clone();
        deactivated.iter_mut().find(|v| v.id == "tenor").unwrap().active = false;
        let updated = svc
            .update_profile("default", ChoirPatch { voices: Some(deactivated), ..Default::default() })
            .await
            .unwrap();
        assert!(!updated.voices.iter().find(|v| v.id == "tenor").unwrap().active);
    }
}
