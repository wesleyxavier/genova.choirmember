//! Scheduled maintenance use cases invoked by `pg_cron` + `pg_net`:
//! - Route A (`heartbeat`): records the UTC execution timestamp in `cron_runs`.
//! - Route B (`cleanup`): deletes expired MongoDB sessions, expired 30-day
//!   trashed songs (objects first, then catalog rows) and orphaned pending
//!   uploads older than 24 hours.

use std::sync::Arc;

use async_trait::async_trait;
use serde::Serialize;
use time::format_description::well_known::Rfc3339;
use time::{Duration, OffsetDateTime};

use super::catalog::ports::SongRepository;
use super::clock::Clock;
use super::error::RepoResult;
use super::file_service::iso_millis;
use super::file_store::{FileStore, SongFileCatalog, PENDING_UPLOAD_MAX_AGE_SECONDS};
use super::ports::{SessionRepository, SocialAuthKeepalive};

pub const DEFAULT_JOB_NAME: &str = "maintenance";
pub const APPWRITE_KEEPALIVE_JOB_NAME: &str = "appwrite_keepalive";
pub const KEEPALIVE_INTERVAL: Duration = Duration::hours(96);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum AppwritePingStatus {
    Ok,
    Skipped,
    Error,
}

impl AppwritePingStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            AppwritePingStatus::Ok => "ok",
            AppwritePingStatus::Skipped => "skipped",
            AppwritePingStatus::Error => "error",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HeartbeatReport {
    pub last_run_at: String,
    pub appwrite_ping: AppwritePingStatus,
}

#[async_trait]
pub trait CronRunRepository: Send + Sync {
    async fn record_run(&self, job_name: &str, run_at_iso: &str) -> RepoResult<()>;
    async fn last_run(&self, job_name: &str) -> RepoResult<Option<String>>;
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupReport {
    pub sessions: u64,
    pub songs: u64,
    pub objects: u64,
    pub orphans: u64,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub errors: Vec<String>,
}

impl CleanupReport {
    pub fn has_partial_errors(&self) -> bool {
        !self.errors.is_empty()
    }
}

pub struct MaintenanceService {
    cron_runs: Arc<dyn CronRunRepository>,
    sessions: Arc<dyn SessionRepository>,
    songs: Arc<dyn SongRepository>,
    file_catalog: Arc<dyn SongFileCatalog>,
    store: Arc<dyn FileStore>,
    clock: Arc<dyn Clock>,
    keepalive: Option<Arc<dyn SocialAuthKeepalive>>,
}

impl MaintenanceService {
    pub fn new(
        cron_runs: Arc<dyn CronRunRepository>,
        sessions: Arc<dyn SessionRepository>,
        songs: Arc<dyn SongRepository>,
        file_catalog: Arc<dyn SongFileCatalog>,
        store: Arc<dyn FileStore>,
        clock: Arc<dyn Clock>,
    ) -> Self {
        Self { cron_runs, sessions, songs, file_catalog, store, clock, keepalive: None }
    }

    pub fn with_keepalive(mut self, keepalive: Option<Arc<dyn SocialAuthKeepalive>>) -> Self {
        self.keepalive = keepalive;
        self
    }

    /// Route A: records `last_run_at` in UTC ISO-8601 format and conditionally runs
    /// the Appwrite keepalive ping when absent or >= 96 hours old.
    pub async fn heartbeat(&self) -> RepoResult<HeartbeatReport> {
        let now = self.clock.now();
        let now_iso = iso_millis(now);
        self.cron_runs.record_run(DEFAULT_JOB_NAME, &now_iso).await?;

        let appwrite_ping = match self.keepalive.as_ref() {
            None => AppwritePingStatus::Skipped,
            Some(client) => {
                let last_ping = self
                    .cron_runs
                    .last_run(APPWRITE_KEEPALIVE_JOB_NAME)
                    .await
                    .ok()
                    .flatten();
                let is_due = match last_ping.as_deref() {
                    None => true,
                    Some(raw) => match OffsetDateTime::parse(raw, &Rfc3339) {
                        Ok(parsed) => now - parsed >= KEEPALIVE_INTERVAL,
                        Err(_) => true,
                    },
                };
                if !is_due {
                    AppwritePingStatus::Skipped
                } else {
                    match client.ping().await {
                        Ok(()) => {
                            if let Err(err) = self
                                .cron_runs
                                .record_run(APPWRITE_KEEPALIVE_JOB_NAME, &now_iso)
                                .await
                            {
                                tracing::warn!(cause = %err, "failed to record appwrite_keepalive run");
                            }
                            AppwritePingStatus::Ok
                        }
                        Err(reason) => {
                            tracing::warn!(reason = %reason, "appwrite keepalive ping failed");
                            AppwritePingStatus::Error
                        }
                    }
                }
            }
        };

        Ok(HeartbeatReport { last_run_at: now_iso, appwrite_ping })
    }

    /// Route B: idempotent, fault-tolerant cleanup of expired sessions,
    /// trashed songs past `deleteAt` (objects deleted BEFORE catalog rows)
    /// and unconfirmed pending uploads older than 24 hours.
    pub async fn cleanup(&self) -> CleanupReport {
        let now = self.clock.now();
        let now_iso = iso_millis(now);
        let orphan_cutoff = iso_millis(now - Duration::seconds(PENDING_UPLOAD_MAX_AGE_SECONDS));
        let mut report = CleanupReport::default();

        // 1. Expired sessions in MongoDB (failure does not abort catalog cleanup).
        match self.sessions.delete_expired(now).await {
            Ok(count) => report.sessions = count,
            Err(err) => report.errors.push(format!("sessions cleanup failed: {err}")),
        }

        // 2. Expired trashed songs in catalog + objects in Blob.
        match self.songs.list_expired_trash(None, &now_iso).await {
            Ok(expired_songs) => {
                for song in expired_songs {
                    let mut all_objects_deleted = true;
                    let mut deleted_for_song = 0u64;
                    for key in song.all_storage_keys() {
                        match self.store.delete(&key).await {
                            Ok(()) => deleted_for_song += 1,
                            Err(err) => {
                                all_objects_deleted = false;
                                report.errors.push(format!(
                                    "failed to delete object {key} for song {}: {err}",
                                    song.id
                                ));
                            }
                        }
                    }
                    if all_objects_deleted {
                        match self.songs.delete_permanently(&song.id).await {
                            Ok(()) => {
                                report.songs += 1;
                                report.objects += deleted_for_song;
                            }
                            Err(err) => {
                                report.errors.push(format!("failed to delete song {}: {err}", song.id));
                            }
                        }
                    }
                }
            }
            Err(err) => report.errors.push(format!("expired trash lookup failed: {err}")),
        }

        // 3. Orphan pending uploads older than 24 hours.
        match self.file_catalog.list_expired_pending_uploads(&orphan_cutoff).await {
            Ok(expired_pending) => {
                for pending in expired_pending {
                    match self.store.delete(&pending.storage_key).await {
                        Ok(()) => {
                            if let Err(err) = self.file_catalog.delete_pending_upload(&pending.storage_key).await {
                                report.errors.push(format!(
                                    "failed to clear pending upload {}: {err}",
                                    pending.storage_key
                                ));
                            } else {
                                report.orphans += 1;
                            }
                        }
                        Err(err) => report.errors.push(format!(
                            "failed to delete orphan object {}: {err}",
                            pending.storage_key
                        )),
                    }
                }
            }
            Err(err) => report.errors.push(format!("pending uploads lookup failed: {err}")),
        }

        report
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::clock::FakeClock;
    use crate::application::file_store::PendingUpload;
    use crate::domain::catalog::song::Song;
    use crate::domain::session::{ClientMode, Role, Session};
    use crate::infrastructure::memory::InMemorySessionRepository;
    use crate::infrastructure::memory_catalog::InMemorySongRepository;
    use crate::infrastructure::memory_files::{InMemoryFileStore, InMemorySongFileCatalog};
    use serde_json::json;
    use std::sync::Mutex;
    use time::macros::datetime;

    #[derive(Default)]
    struct InMemoryCronRuns {
        runs: Mutex<std::collections::HashMap<String, String>>,
    }

    #[async_trait]
    impl CronRunRepository for InMemoryCronRuns {
        async fn record_run(&self, job_name: &str, run_at_iso: &str) -> RepoResult<()> {
            self.runs.lock().unwrap().insert(job_name.into(), run_at_iso.into());
            Ok(())
        }
        async fn last_run(&self, job_name: &str) -> RepoResult<Option<String>> {
            Ok(self.runs.lock().unwrap().get(job_name).cloned())
        }
    }

    fn make_session(hash: &str, expires_at: time::OffsetDateTime) -> Session {
        Session {
            id_hash: hash.into(),
            role: Role::Conductor,
            mode: Role::Conductor,
            email: "r@x.y".into(),
            client_mode: ClientMode::Web,
            device_id: hash.into(),
            created_at: expires_at - Duration::hours(1),
            last_activity_at: expires_at - Duration::minutes(10),
            expires_at,
        }
    }

    #[tokio::test]
    async fn heartbeat_records_clock_timestamp() {
        let now = datetime!(2026-12-20 06:00:00 UTC);
        let cron_runs = Arc::new(InMemoryCronRuns::default());
        let service = MaintenanceService::new(
            cron_runs.clone(),
            Arc::new(InMemorySessionRepository::default()),
            Arc::new(InMemorySongRepository::default()),
            Arc::new(InMemorySongFileCatalog::default()),
            Arc::new(InMemoryFileStore::default()),
            Arc::new(FakeClock::new(now)),
        );
        let got = service.heartbeat().await.unwrap();
        assert_eq!(got.last_run_at, "2026-12-20T06:00:00.000Z");
        assert_eq!(got.appwrite_ping, AppwritePingStatus::Skipped);
        assert_eq!(cron_runs.last_run(DEFAULT_JOB_NAME).await.unwrap().as_deref(), Some("2026-12-20T06:00:00.000Z"));
    }

    struct FakeKeepalive {
        result: Mutex<Result<(), String>>,
        calls: Mutex<usize>,
    }

    impl FakeKeepalive {
        fn new(result: Result<(), String>) -> Self {
            Self { result: Mutex::new(result), calls: Mutex::new(0) }
        }
        fn call_count(&self) -> usize {
            *self.calls.lock().unwrap()
        }
    }

    #[async_trait]
    impl SocialAuthKeepalive for FakeKeepalive {
        async fn ping(&self) -> Result<(), String> {
            *self.calls.lock().unwrap() += 1;
            self.result.lock().unwrap().clone()
        }
    }

    #[tokio::test]
    async fn heartbeat_runs_keepalive_every_96_hours_and_skips_in_between() {
        let now = datetime!(2026-12-20 06:00:00 UTC);
        let cron_runs = Arc::new(InMemoryCronRuns::default());
        let keepalive = Arc::new(FakeKeepalive::new(Ok(())));
        let clock = FakeClock::new(now);

        let service = MaintenanceService::new(
            cron_runs.clone(),
            Arc::new(InMemorySessionRepository::default()),
            Arc::new(InMemorySongRepository::default()),
            Arc::new(InMemorySongFileCatalog::default()),
            Arc::new(InMemoryFileStore::default()),
            Arc::new(clock.clone()),
        )
        .with_keepalive(Some(keepalive.clone()));

        // First run: due immediately.
        let r1 = service.heartbeat().await.unwrap();
        assert_eq!(r1.appwrite_ping, AppwritePingStatus::Ok);
        assert_eq!(keepalive.call_count(), 1);
        assert_eq!(
            cron_runs.last_run(APPWRITE_KEEPALIVE_JOB_NAME).await.unwrap().as_deref(),
            Some("2026-12-20T06:00:00.000Z")
        );

        // 95 hours later: skipped.
        clock.advance(Duration::hours(95));
        let r2 = service.heartbeat().await.unwrap();
        assert_eq!(r2.appwrite_ping, AppwritePingStatus::Skipped);
        assert_eq!(keepalive.call_count(), 1);

        // 1 more hour (96h total): due again.
        clock.advance(Duration::hours(1));
        let r3 = service.heartbeat().await.unwrap();
        assert_eq!(r3.appwrite_ping, AppwritePingStatus::Ok);
        assert_eq!(keepalive.call_count(), 2);
    }

    #[tokio::test]
    async fn heartbeat_keepalive_error_does_not_update_timestamp() {
        let now = datetime!(2026-12-20 06:00:00 UTC);
        let cron_runs = Arc::new(InMemoryCronRuns::default());
        let keepalive = Arc::new(FakeKeepalive::new(Err("status 500".into())));
        let service = MaintenanceService::new(
            cron_runs.clone(),
            Arc::new(InMemorySessionRepository::default()),
            Arc::new(InMemorySongRepository::default()),
            Arc::new(InMemorySongFileCatalog::default()),
            Arc::new(InMemoryFileStore::default()),
            Arc::new(FakeClock::new(now)),
        )
        .with_keepalive(Some(keepalive.clone()));

        let report = service.heartbeat().await.unwrap();
        assert_eq!(report.appwrite_ping, AppwritePingStatus::Error);
        assert_eq!(keepalive.call_count(), 1);
        assert_eq!(cron_runs.last_run(DEFAULT_JOB_NAME).await.unwrap().as_deref(), Some("2026-12-20T06:00:00.000Z"));
        assert!(cron_runs.last_run(APPWRITE_KEEPALIVE_JOB_NAME).await.unwrap().is_none());
    }

    #[tokio::test]
    async fn cleanup_removes_expired_sessions_trash_and_orphans_and_is_idempotent() {
        let now = datetime!(2026-12-20 06:00:00 UTC);
        let sessions = Arc::new(InMemorySessionRepository::default());
        sessions.create(&make_session("exp1", now - Duration::minutes(5)), 20).await.unwrap();
        sessions.create(&make_session("exp2", now - Duration::seconds(1)), 20).await.unwrap();
        sessions.create(&make_session("active", now + Duration::hours(1)), 20).await.unwrap();

        let songs = Arc::new(InMemorySongRepository::default());
        let store = Arc::new(InMemoryFileStore::default());
        let file_catalog = Arc::new(InMemorySongFileCatalog::default());

        let old_song: Song = serde_json::from_value(json!({
            "id": "old", "choirId": "c1", "presentationId": "", "title": "Old",
            "deleteAt": iso_millis(now - Duration::days(1)),
            "files": [{ "id": "f1", "songId": "old", "type": "pdf", "label": "PDF", "fileName": "o.pdf", "storageKey": "old--1.pdf", "mimeType": "application/pdf", "sizeBytes": 4, "active": true }]
        })).unwrap();
        let kept_song: Song = serde_json::from_value(json!({
            "id": "kept", "choirId": "c1", "presentationId": "", "title": "Kept",
            "deleteAt": iso_millis(now + Duration::days(1)),
            "files": []
        })).unwrap();
        songs.insert(old_song);
        songs.insert(kept_song);
        store.insert_at("old--1.pdf", "o.pdf", "application/pdf", b"data".to_vec());

        file_catalog
            .create_pending_upload(&PendingUpload {
                storage_key: "orphan--1.pdf".into(),
                song_id: "kept".into(),
                kind: "pdf".into(),
                label: "PDF".into(),
                voice_id: None,
                file_name: "or.pdf".into(),
                mime_type: "application/pdf".into(),
                declared_size: 4,
                replace_mode: "slot".into(),
                duration_sec: None,
                created_by: "r@x.y".into(),
                created_at: iso_millis(now - Duration::hours(25)),
                expires_at: iso_millis(now - Duration::hours(24)),
            })
            .await
            .unwrap();
        store.insert_at("orphan--1.pdf", "or.pdf", "application/pdf", b"data".to_vec());

        let service = MaintenanceService::new(
            Arc::new(InMemoryCronRuns::default()),
            sessions.clone(),
            songs.clone(),
            file_catalog.clone(),
            store.clone(),
            Arc::new(FakeClock::new(now)),
        );

        let first = service.cleanup().await;
        assert_eq!(first.sessions, 2);
        assert_eq!(first.songs, 1);
        assert_eq!(first.objects, 1);
        assert_eq!(first.orphans, 1);
        assert!(!first.has_partial_errors());
        assert!(songs.get("old").is_none());
        assert!(songs.get("kept").is_some());
        assert!(store.content("old--1.pdf").is_none());
        assert!(store.content("orphan--1.pdf").is_none());
        assert_eq!(file_catalog.pending_count(), 0);

        let second = service.cleanup().await;
        assert_eq!(second, CleanupReport::default());
    }

    #[tokio::test]
    async fn cleanup_keeps_song_when_store_delete_fails_and_reports_mongo_failure() {
        let now = datetime!(2026-12-20 06:00:00 UTC);
        let sessions = Arc::new(InMemorySessionRepository::default());
        sessions.set_failing(true);

        let songs = Arc::new(InMemorySongRepository::default());
        let store = Arc::new(InMemoryFileStore::default());
        store.set_delete_failing(true);
        let old_song: Song = serde_json::from_value(json!({
            "id": "old", "choirId": "c1", "presentationId": "", "title": "Old",
            "deleteAt": iso_millis(now - Duration::days(1)),
            "files": [{ "id": "f1", "songId": "old", "type": "pdf", "label": "PDF", "fileName": "o.pdf", "storageKey": "old--1.pdf", "mimeType": "application/pdf", "sizeBytes": 4, "active": true }]
        })).unwrap();
        songs.insert(old_song);

        let service = MaintenanceService::new(
            Arc::new(InMemoryCronRuns::default()),
            sessions,
            songs.clone(),
            Arc::new(InMemorySongFileCatalog::default()),
            store,
            Arc::new(FakeClock::new(now)),
        );
        let report = service.cleanup().await;
        assert!(report.has_partial_errors());
        assert_eq!(report.songs, 0);
        assert!(songs.get("old").is_some());
    }
}
