//! In-memory catalog ports: used by unit and functional tests (no MongoDB).

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use async_trait::async_trait;

use crate::application::catalog::ports::{
    ChoirRepository, NoticeRepository, PresentationRepository, SongRepository, StoredFiles,
};
use crate::application::error::{RepoResult, RepositoryError};
use crate::domain::catalog::choir::Choir;
use crate::domain::catalog::notice::Notice;
use crate::domain::catalog::presentation::Presentation;
use crate::domain::catalog::song::{normalize_title, Song};

/// Makes every call of a fake fail, to simulate an unavailable database.
#[derive(Default)]
pub struct Fault(AtomicBool);

impl Fault {
    pub fn set(&self, failing: bool) {
        self.0.store(failing, Ordering::SeqCst);
    }

    fn check(&self) -> RepoResult<()> {
        if self.0.load(Ordering::SeqCst) {
            Err(RepositoryError::new("simulated database failure: connection refused at secret-host:27017"))
        } else {
            Ok(())
        }
    }
}

#[derive(Default)]
pub struct InMemoryChoirRepository {
    choirs: Mutex<HashMap<String, Choir>>,
    pub fault: Fault,
}

#[async_trait]
impl ChoirRepository for InMemoryChoirRepository {
    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Choir>> {
        self.fault.check()?;
        Ok(self.choirs.lock().unwrap().get(id).cloned())
    }

    async fn save(&self, choir: &Choir) -> RepoResult<()> {
        self.fault.check()?;
        self.choirs.lock().unwrap().insert(choir.id.clone(), choir.clone());
        Ok(())
    }
}

#[derive(Default)]
pub struct InMemoryNoticeRepository {
    notices: Mutex<Vec<Notice>>,
    pub fault: Fault,
}

#[async_trait]
impl NoticeRepository for InMemoryNoticeRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Notice>> {
        self.fault.check()?;
        let mut list: Vec<Notice> = self
            .notices
            .lock()
            .unwrap()
            .iter()
            .filter(|n| n.choir_id == choir_id)
            .cloned()
            .collect();
        list.sort_by(|a, b| b.created_at.cmp(&a.created_at));
        Ok(list)
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Notice>> {
        self.fault.check()?;
        Ok(self.notices.lock().unwrap().iter().find(|n| n.id == id).cloned())
    }

    async fn save(&self, notice: &Notice) -> RepoResult<()> {
        self.fault.check()?;
        let mut list = self.notices.lock().unwrap();
        match list.iter_mut().find(|n| n.id == notice.id) {
            Some(slot) => *slot = notice.clone(),
            None => list.push(notice.clone()),
        }
        Ok(())
    }

    async fn delete(&self, id: &str) -> RepoResult<bool> {
        self.fault.check()?;
        let mut list = self.notices.lock().unwrap();
        let before = list.len();
        list.retain(|n| n.id != id);
        Ok(list.len() != before)
    }
}

#[derive(Default)]
pub struct InMemoryPresentationRepository {
    presentations: Mutex<Vec<Presentation>>,
    pub fault: Fault,
}

impl InMemoryPresentationRepository {
    pub fn insert(&self, presentation: Presentation) {
        self.presentations.lock().unwrap().push(presentation.normalized());
    }
}

#[async_trait]
impl PresentationRepository for InMemoryPresentationRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Presentation>> {
        self.fault.check()?;
        let mut list: Vec<Presentation> = self
            .presentations
            .lock()
            .unwrap()
            .iter()
            .filter(|p| p.choir_id == choir_id)
            .cloned()
            .collect();
        list.sort_by(|a, b| a.order.as_f64().partial_cmp(&b.order.as_f64()).unwrap_or(std::cmp::Ordering::Equal));
        Ok(list)
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Presentation>> {
        self.fault.check()?;
        Ok(self.presentations.lock().unwrap().iter().find(|p| p.id == id).cloned())
    }

    async fn save(&self, presentation: &Presentation) -> RepoResult<()> {
        self.fault.check()?;
        let mut list = self.presentations.lock().unwrap();
        let stored = presentation.clone().normalized();
        match list.iter_mut().find(|p| p.id == presentation.id) {
            Some(slot) => *slot = stored,
            None => list.push(stored),
        }
        Ok(())
    }

    async fn delete(&self, id: &str) -> RepoResult<bool> {
        self.fault.check()?;
        let mut list = self.presentations.lock().unwrap();
        let before = list.len();
        list.retain(|p| p.id != id);
        Ok(list.len() != before)
    }
}

#[derive(Default)]
pub struct InMemorySongRepository {
    songs: Mutex<Vec<Song>>,
    pub fault: Fault,
}

impl InMemorySongRepository {
    /// Test helper: stores the song as is.
    pub fn insert(&self, song: Song) {
        let mut list = self.songs.lock().unwrap();
        match list.iter_mut().find(|s| s.id == song.id) {
            Some(slot) => *slot = song,
            None => list.push(song),
        }
    }

    pub fn get(&self, id: &str) -> Option<Song> {
        self.songs.lock().unwrap().iter().find(|s| s.id == id).cloned()
    }

    pub fn len(&self) -> usize {
        self.songs.lock().unwrap().len()
    }

    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }
}

#[async_trait]
impl SongRepository for InMemorySongRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Song>> {
        self.fault.check()?;
        let mut list: Vec<Song> = self
            .songs
            .lock()
            .unwrap()
            .iter()
            .filter(|s| s.choir_id == choir_id)
            .cloned()
            .collect();
        list.sort_by(|a, b| b.created_at.cmp(&a.created_at));
        Ok(list)
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Song>> {
        self.fault.check()?;
        Ok(self.get(id))
    }

    async fn find_by_ids(&self, ids: &[String]) -> RepoResult<Vec<Song>> {
        self.fault.check()?;
        Ok(self
            .songs
            .lock()
            .unwrap()
            .iter()
            .filter(|s| ids.contains(&s.id))
            .cloned()
            .collect())
    }

    async fn title_taken(&self, choir_id: &str, title_norm: &str, except_id: &str) -> RepoResult<bool> {
        self.fault.check()?;
        Ok(self.songs.lock().unwrap().iter().any(|s| {
            s.choir_id == choir_id
                && s.id != except_id
                && !s.is_trashed()
                && s.title_norm.clone().unwrap_or_else(|| normalize_title(&s.title)) == title_norm
        }))
    }

    async fn save(&self, song: &Song) -> RepoResult<()> {
        self.fault.check()?;
        self.insert(song.clone());
        Ok(())
    }

    async fn save_metadata(&self, song: &Song) -> RepoResult<()> {
        self.fault.check()?;
        let mut list = self.songs.lock().unwrap();
        match list.iter_mut().find(|s| s.id == song.id) {
            Some(slot) => {
                let files = std::mem::take(&mut slot.files);
                *slot = Song { files, ..song.clone() };
            }
            None => list.push(Song { files: Vec::new(), ..song.clone() }),
        }
        Ok(())
    }

    async fn mark_deleted(&self, id: &str, delete_at: &str, updated_at: &str) -> RepoResult<bool> {
        self.fault.check()?;
        let mut list = self.songs.lock().unwrap();
        match list.iter_mut().find(|s| s.id == id) {
            Some(song) => {
                song.delete_at = Some(delete_at.to_string());
                song.updated_at = updated_at.to_string();
                Ok(true)
            }
            None => Ok(false),
        }
    }

    async fn clear_deleted(&self, id: &str, updated_at: &str) -> RepoResult<bool> {
        self.fault.check()?;
        let mut list = self.songs.lock().unwrap();
        match list.iter_mut().find(|s| s.id == id) {
            Some(song) => {
                song.delete_at = None;
                song.updated_at = updated_at.to_string();
                Ok(true)
            }
            None => Ok(false),
        }
    }

    async fn delete_permanently(&self, id: &str) -> RepoResult<()> {
        self.fault.check()?;
        self.songs.lock().unwrap().retain(|s| s.id != id);
        Ok(())
    }

    async fn list_expired_trash(&self, choir_id: Option<&str>, now_iso: &str) -> RepoResult<Vec<Song>> {
        self.fault.check()?;
        Ok(self
            .songs
            .lock()
            .unwrap()
            .iter()
            .filter(|s| choir_id.is_none_or(|c| s.choir_id == c))
            .filter(|s| s.delete_at.as_deref().is_some_and(|d| d <= now_iso))
            .cloned()
            .collect())
    }

    async fn voices_in_use(&self, choir_id: &str, voice_ids: &[String]) -> RepoResult<bool> {
        self.fault.check()?;
        Ok(self.songs.lock().unwrap().iter().any(|s| {
            s.choir_id == choir_id
                && s.files
                    .iter()
                    .any(|f| f.voice_id.as_ref().is_some_and(|v| voice_ids.contains(v)))
        }))
    }
}

/// Stand-in for the GridFS bucket: key -> size.
#[derive(Default)]
pub struct InMemoryFileStore {
    files: Mutex<HashMap<String, u64>>,
    pub fault: Fault,
}

impl InMemoryFileStore {
    pub fn put(&self, key: &str, size: u64) {
        self.files.lock().unwrap().insert(key.to_string(), size);
    }

    pub fn contains(&self, key: &str) -> bool {
        self.files.lock().unwrap().contains_key(key)
    }
}

#[async_trait]
impl StoredFiles for InMemoryFileStore {
    async fn delete(&self, key: &str) -> RepoResult<()> {
        self.fault.check()?;
        self.files.lock().unwrap().remove(key);
        Ok(())
    }

    async fn total_bytes(&self) -> RepoResult<u64> {
        self.fault.check()?;
        Ok(self.files.lock().unwrap().values().sum())
    }
}
