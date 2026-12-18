use std::sync::Arc;

use super::ports::{SongRepository, StoredFiles};
use super::DataResult;
use crate::application::clock::Clock;
use crate::domain::catalog::dates::iso_millis;
use crate::domain::catalog::song::Song;

pub const DEFAULT_STORAGE_LIMIT_BYTES: u64 = 300 * 1024 * 1024;
pub const DEFAULT_STORAGE_WARN_PERCENT: u8 = 80;

/// Informative storage limits. Nothing is blocked when they are exceeded.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct StorageLimits {
    pub limit_bytes: u64,
    pub warn_percent: u8,
}

impl Default for StorageLimits {
    fn default() -> Self {
        Self { limit_bytes: DEFAULT_STORAGE_LIMIT_BYTES, warn_percent: DEFAULT_STORAGE_WARN_PERCENT }
    }
}

impl StorageLimits {
    /// Reads `STORAGE_LIMIT_BYTES` and `STORAGE_WARN_PERCENT`. A missing or
    /// invalid value (not a number, zero limit, percent above 100) uses the default.
    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Self {
        let defaults = Self::default();
        let limit_bytes = lookup("STORAGE_LIMIT_BYTES")
            .and_then(|v| v.trim().parse::<u64>().ok())
            .filter(|v| *v > 0)
            .unwrap_or(defaults.limit_bytes);
        let warn_percent = lookup("STORAGE_WARN_PERCENT")
            .and_then(|v| v.trim().parse::<u8>().ok())
            .filter(|v| *v <= 100)
            .unwrap_or(defaults.warn_percent);
        Self { limit_bytes, warn_percent }
    }

    pub fn from_env() -> Self {
        Self::from_lookup(|name| std::env::var(name).ok())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct StorageUsage {
    pub total_bytes: u64,
    pub limit_bytes: u64,
    pub warn_percent: u8,
}

#[derive(Debug, Clone, Default)]
pub struct PurgeRequest {
    pub ids: Vec<String>,
    pub purge_expired: bool,
    pub choir_id: Option<String>,
}

pub struct StorageService {
    songs: Arc<dyn SongRepository>,
    files: Arc<dyn StoredFiles>,
    clock: Arc<dyn Clock>,
    limits: StorageLimits,
}

impl StorageService {
    pub fn new(
        songs: Arc<dyn SongRepository>,
        files: Arc<dyn StoredFiles>,
        clock: Arc<dyn Clock>,
        limits: StorageLimits,
    ) -> Self {
        Self { songs, files, clock, limits }
    }

    pub async fn usage(&self) -> DataResult<StorageUsage> {
        Ok(StorageUsage {
            total_bytes: self.files.total_bytes().await?,
            limit_bytes: self.limits.limit_bytes,
            warn_percent: self.limits.warn_percent,
        })
    }

    /// Deletes trashed songs for good: first their files, then the document.
    /// Only songs that already have `deleteAt` are touched. Returns the purged ids.
    pub async fn purge(&self, request: PurgeRequest) -> DataResult<Vec<String>> {
        let mut targets: Vec<Song> = Vec::new();

        if !request.ids.is_empty() {
            for song in self.songs.find_by_ids(&request.ids).await? {
                if song.is_trashed() {
                    upsert_target(&mut targets, song);
                }
            }
        }
        if request.purge_expired {
            let now = iso_millis(self.clock.now());
            let choir = request.choir_id.as_deref().filter(|c| !c.is_empty());
            for song in self.songs.list_expired_trash(choir, &now).await? {
                upsert_target(&mut targets, song);
            }
        }

        let mut purged = Vec::with_capacity(targets.len());
        for target in targets {
            // Read again, like the legacy use case: a concurrent purge may have removed it.
            if let Some(song) = self.songs.find_by_id(&target.id).await? {
                for key in song.all_storage_keys() {
                    self.files.delete(&key).await?;
                }
                self.songs.delete_permanently(&song.id).await?;
            }
            purged.push(target.id);
        }
        Ok(purged)
    }
}

fn upsert_target(targets: &mut Vec<Song>, song: Song) {
    match targets.iter_mut().find(|t| t.id == song.id) {
        Some(slot) => *slot = song,
        None => targets.push(song),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::clock::FakeClock;
    use crate::infrastructure::memory_catalog::{InMemoryFileStore, InMemorySongRepository};
    use serde_json::json;
    use std::collections::HashMap;
    use time::OffsetDateTime;

    const KEY_A: &str = "aaaaaaaaaaaaaaaaaaaaaaaa";
    const KEY_B: &str = "bbbbbbbbbbbbbbbbbbbbbbbb";

    struct Fixture {
        svc: StorageService,
        songs: Arc<InMemorySongRepository>,
        files: Arc<InMemoryFileStore>,
    }

    fn fixture() -> Fixture {
        let clock = FakeClock::new(OffsetDateTime::from_unix_timestamp(1_800_000_000).unwrap());
        let songs = Arc::new(InMemorySongRepository::default());
        let files = Arc::new(InMemoryFileStore::default());
        let svc = StorageService::new(songs.clone(), files.clone(), Arc::new(clock), StorageLimits::default());
        Fixture { svc, songs, files }
    }

    fn song(id: &str, delete_at: Option<&str>, key: &str) -> Song {
        serde_json::from_value(json!({
            "id": id, "choirId": "default", "title": id, "deleteAt": delete_at,
            "files": [{"id": format!("f-{id}"), "type": "pdf", "sizeBytes": 5, "active": true, "storageKey": key}]
        }))
        .unwrap()
    }

    #[test]
    fn limits_default_and_parse() {
        let none = StorageLimits::from_lookup(|_| None);
        assert_eq!(none, StorageLimits { limit_bytes: 314_572_800, warn_percent: 80 });
        let env: HashMap<&str, &str> = [("STORAGE_LIMIT_BYTES", "1000"), ("STORAGE_WARN_PERCENT", "50")].into();
        let set = StorageLimits::from_lookup(|n| env.get(n).map(|v| v.to_string()));
        assert_eq!(set, StorageLimits { limit_bytes: 1000, warn_percent: 50 });
    }

    #[test]
    fn invalid_limits_fall_back_to_the_defaults() {
        for (limit, percent) in [("abc", "x"), ("0", "101"), ("-5", "-1")] {
            let env: HashMap<&str, &str> = [("STORAGE_LIMIT_BYTES", limit), ("STORAGE_WARN_PERCENT", percent)].into();
            let got = StorageLimits::from_lookup(|n| env.get(n).map(|v| v.to_string()));
            assert_eq!(got, StorageLimits::default(), "{limit} {percent}");
        }
    }

    #[tokio::test]
    async fn usage_reports_total_and_limits() {
        let f = fixture();
        f.files.put(KEY_A, 100);
        f.files.put(KEY_B, 50);
        let usage = f.svc.usage().await.unwrap();
        assert_eq!(usage, StorageUsage { total_bytes: 150, limit_bytes: 314_572_800, warn_percent: 80 });
    }

    #[tokio::test]
    async fn purge_by_id_removes_files_then_the_song() {
        let f = fixture();
        f.files.put(KEY_A, 5);
        f.songs.insert(song("s1", Some("2027-02-01T00:00:00.000Z"), KEY_A));
        let purged = f
            .svc
            .purge(PurgeRequest { ids: vec!["s1".into()], ..Default::default() })
            .await
            .unwrap();
        assert_eq!(purged, ["s1"]);
        assert!(f.songs.get("s1").is_none());
        assert!(!f.files.contains(KEY_A));
    }

    #[tokio::test]
    async fn purge_never_touches_a_song_that_is_not_trashed() {
        let f = fixture();
        f.files.put(KEY_A, 5);
        f.songs.insert(song("live", None, KEY_A));
        let purged = f
            .svc
            .purge(PurgeRequest { ids: vec!["live".into(), "ghost".into()], ..Default::default() })
            .await
            .unwrap();
        assert!(purged.is_empty());
        assert!(f.songs.get("live").is_some());
        assert!(f.files.contains(KEY_A));
    }

    #[tokio::test]
    async fn purge_expired_only_takes_songs_past_their_deadline() {
        let f = fixture();
        f.files.put(KEY_A, 5);
        f.files.put(KEY_B, 5);
        // "now" is 2027-01-15T08:00:00Z
        f.songs.insert(song("old", Some("2027-01-10T00:00:00.000Z"), KEY_A));
        f.songs.insert(song("fresh", Some("2027-02-01T00:00:00.000Z"), KEY_B));
        let purged = f
            .svc
            .purge(PurgeRequest { purge_expired: true, ..Default::default() })
            .await
            .unwrap();
        assert_eq!(purged, ["old"]);
        assert!(f.songs.get("fresh").is_some());
        assert!(f.files.contains(KEY_B));
    }

    #[tokio::test]
    async fn purge_expired_can_be_limited_to_a_choir() {
        let f = fixture();
        f.files.put(KEY_A, 5);
        let mut other = song("other", Some("2027-01-10T00:00:00.000Z"), KEY_A);
        other.choir_id = "other".into();
        f.songs.insert(other);
        let purged = f
            .svc
            .purge(PurgeRequest { purge_expired: true, choir_id: Some("default".into()), ..Default::default() })
            .await
            .unwrap();
        assert!(purged.is_empty());
        let purged = f
            .svc
            .purge(PurgeRequest { purge_expired: true, choir_id: Some("other".into()), ..Default::default() })
            .await
            .unwrap();
        assert_eq!(purged, ["other"]);
    }

    #[tokio::test]
    async fn id_and_expiry_hits_are_not_duplicated() {
        let f = fixture();
        f.songs.insert(song("old", Some("2027-01-10T00:00:00.000Z"), KEY_A));
        let purged = f
            .svc
            .purge(PurgeRequest { ids: vec!["old".into()], purge_expired: true, choir_id: None })
            .await
            .unwrap();
        assert_eq!(purged, ["old"]);
    }

    #[tokio::test]
    async fn nothing_to_purge_gives_an_empty_result() {
        let f = fixture();
        assert!(f.svc.purge(PurgeRequest::default()).await.unwrap().is_empty());
    }
}
