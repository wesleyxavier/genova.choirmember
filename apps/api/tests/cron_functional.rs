//! Functional tests for cron routes (UC-06, UC-07): Bearer constant-time check,
//! 503 when unset, 401 on wrong/missing secret or session cookie, 200 on success,
//! 207 when MongoDB session cleanup fails while catalog cleanup succeeds, and
//! exemption from browser `origin_guard`.

mod common;

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use api::application::clock::FakeClock;
use api::application::error::RepoResult;
use api::application::file_store::{PendingUpload, SongFileCatalog};
use api::application::maintenance_service::{CronRunRepository, MaintenanceService};
use api::application::ports::SessionRepository;
use api::di::{AppState, Ports};
use api::domain::catalog::song::Song;
use api::domain::session::{ClientMode, Role, Session};
use api::infrastructure::memory::{
    InMemoryIdempotencyStore, InMemoryRateLimitStore, InMemorySessionRepository,
};
use api::infrastructure::memory_catalog::InMemorySongRepository;
use api::infrastructure::memory_files::{InMemoryFileStore, InMemorySongFileCatalog};
use api::presentation::handlers::cron::{self, CronModule};
use api::presentation::router::build_router_with;
use async_trait::async_trait;
use axum::body::Body;
use axum::http::{header, Method, Request, StatusCode};
use common::*;
use serde_json::json;
use time::Duration;

#[derive(Default)]
struct InMemoryCronRuns(Mutex<HashMap<String, String>>);

#[async_trait]
impl CronRunRepository for InMemoryCronRuns {
    async fn record_run(&self, job_name: &str, run_at_iso: &str) -> RepoResult<()> {
        self.0.lock().unwrap().insert(job_name.into(), run_at_iso.into());
        Ok(())
    }
    async fn last_run(&self, job_name: &str) -> RepoResult<Option<String>> {
        Ok(self.0.lock().unwrap().get(job_name).cloned())
    }
}

struct CronApp {
    app: TestApp,
    songs: Arc<InMemorySongRepository>,
    store: Arc<InMemoryFileStore>,
    file_catalog: Arc<InMemorySongFileCatalog>,
}

impl CronApp {
    fn new(cron_secret: Option<&str>) -> Self {
        let extra: Vec<(&str, &str)> = match cron_secret {
            Some(s) => vec![("CRON_SECRET", s)],
            None => vec![],
        };
        let mut config = config_with(&extra);
        let static_dir = tempfile::tempdir().unwrap();
        std::fs::write(static_dir.path().join("index.html"), "spa").unwrap();
        config.static_dir = static_dir.path().to_path_buf();

        let clock = FakeClock::new(start_time());
        let sessions = Arc::new(InMemorySessionRepository::default());
        let ports = Ports {
            sessions: sessions.clone(),
            rate_limits: Arc::new(InMemoryRateLimitStore::default()),
            idempotency: Arc::new(InMemoryIdempotencyStore::default()),
            clock: Arc::new(clock.clone()),
        };
        let state = AppState::new(config, ports);
        let songs = Arc::new(InMemorySongRepository::default());
        let store = Arc::new(InMemoryFileStore::default());
        let file_catalog = Arc::new(InMemorySongFileCatalog::default());
        let service = Arc::new(MaintenanceService::new(
            Arc::new(InMemoryCronRuns::default()),
            sessions.clone(),
            songs.clone(),
            file_catalog.clone(),
            store.clone(),
            Arc::new(clock.clone()),
        ));
        let router = build_router_with(state.clone(), cron::routes(CronModule { service }));
        Self {
            app: TestApp {
                router,
                clock,
                sessions,
                songs: Default::default(),
                notices: Default::default(),
                state,
                static_dir,
            },
            songs,
            store,
            file_catalog,
        }
    }

    async fn post_cron(&self, path: &str, bearer: Option<&str>, cookie: Option<&str>) -> Response {
        let mut b = Request::builder().method(Method::POST).uri(path);
        // Deliberately omit Origin header to prove pg_net works without it.
        if let Some(tok) = bearer {
            b = b.header(header::AUTHORIZATION, format!("Bearer {tok}"));
        }
        if let Some(c) = cookie {
            b = b.header(header::COOKIE, c);
        }
        self.app.send(b.body(Body::empty()).unwrap()).await
    }
}

#[tokio::test]
async fn unset_cron_secret_returns_503() {
    let c = CronApp::new(None);
    assert_eq!(c.post_cron("/api/cron/heartbeat", Some("any"), None).await.status, StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(c.post_cron("/api/cron/cleanup", Some("any"), None).await.status, StatusCode::SERVICE_UNAVAILABLE);
}

#[tokio::test]
async fn heartbeat_and_cleanup_require_bearer_not_session_cookie() {
    let c = CronApp::new(Some("super-cron-secret"));
    let cookie = c.app.login_conductor("web").await;

    assert_eq!(c.post_cron("/api/cron/heartbeat", None, Some(&cookie)).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(c.post_cron("/api/cron/heartbeat", Some("wrong"), None).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(c.post_cron("/api/cron/cleanup", None, Some(&cookie)).await.status, StatusCode::UNAUTHORIZED);

    let ok = c.post_cron("/api/cron/heartbeat", Some("super-cron-secret"), None).await;
    assert_eq!(ok.status, StatusCode::OK);
    assert!(ok.json()["lastRunAt"].as_str().is_some());
}

#[tokio::test]
async fn cleanup_returns_200_and_is_idempotent() {
    let c = CronApp::new(Some("super-cron-secret"));
    let now = start_time();
    c.app
        .sessions
        .create(
            &Session {
                id_hash: "expired-hash".into(),
                role: Role::Conductor,
                mode: Role::Conductor,
                email: "r@x.y".into(),
                client_mode: ClientMode::Web,
                device_id: "d1".into(),
                created_at: now - Duration::hours(2),
                last_activity_at: now - Duration::hours(1),
                expires_at: now - Duration::minutes(1),
            },
            20,
        )
        .await
        .unwrap();
    let expired_song: Song = serde_json::from_value(json!({
        "id": "e2e-expired", "choirId": "c1", "presentationId": "", "title": "Expired",
        "deleteAt": "2020-01-01T00:00:00.000Z",
        "files": [{
            "id": "f1", "songId": "e2e-expired", "type": "pdf", "label": "PDF",
            "fileName": "x.pdf", "storageKey": "e2e-expired--1.pdf",
            "mimeType": "application/pdf", "sizeBytes": 4, "active": true
        }]
    }))
    .unwrap();
    c.songs.insert(expired_song);
    c.store.insert_at("e2e-expired--1.pdf", "x.pdf", "application/pdf", b"data".to_vec());
    c.file_catalog
        .create_pending_upload(&PendingUpload {
            storage_key: "e2e-orphan--1.pdf".into(),
            song_id: "e2e-expired".into(),
            kind: "pdf".into(),
            label: "PDF".into(),
            voice_id: None,
            file_name: "o.pdf".into(),
            mime_type: "application/pdf".into(),
            declared_size: 4,
            replace_mode: "slot".into(),
            duration_sec: None,
            created_by: "r@x.y".into(),
            created_at: "2020-01-01T00:00:00.000Z".into(),
            expires_at: "2020-01-01T00:05:00.000Z".into(),
        })
        .await
        .unwrap();
    c.store.insert_at("e2e-orphan--1.pdf", "o.pdf", "application/pdf", b"data".to_vec());

    let r1 = c.post_cron("/api/cron/cleanup", Some("super-cron-secret"), None).await;
    assert_eq!(r1.status, StatusCode::OK, "{}", r1.text());
    assert_eq!(r1.json()["sessions"], 1);
    assert_eq!(r1.json()["songs"], 1);
    assert_eq!(r1.json()["objects"], 1);
    assert_eq!(r1.json()["orphans"], 1);

    let r2 = c.post_cron("/api/cron/cleanup", Some("super-cron-secret"), None).await;
    assert_eq!(r2.status, StatusCode::OK);
    assert_eq!(r2.json()["sessions"], 0);
    assert_eq!(r2.json()["songs"], 0);
    assert_eq!(r2.json()["orphans"], 0);
}

#[tokio::test]
async fn cleanup_returns_207_when_mongo_unavailable() {
    let c = CronApp::new(Some("super-cron-secret"));
    c.app.sessions.set_failing(true);
    let r = c.post_cron("/api/cron/cleanup", Some("super-cron-secret"), None).await;
    assert_eq!(r.status, StatusCode::MULTI_STATUS);
    assert!(!r.json()["errors"].as_array().unwrap().is_empty());
}
