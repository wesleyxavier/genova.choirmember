//! Functional tests for the direct-to-Blob file routes (UC-01, UC-02, UC-04).

mod common;

use std::sync::Arc;

use api::application::clock::FakeClock;
use api::di::files::FilesModule;
use api::di::{AppState, Ports};
use api::infrastructure::memory::{
    InMemoryIdempotencyStore, InMemoryRateLimitStore, InMemorySessionRepository,
};
use api::infrastructure::memory_files::{InMemoryFileStore, InMemorySongFileCatalog};
use api::presentation::handlers::files as file_routes;
use api::presentation::router::build_router_with;
use axum::http::{Method, StatusCode};
use common::*;
use serde_json::json;

struct FilesApp {
    app: TestApp,
    store: Arc<InMemoryFileStore>,
    catalog: Arc<InMemorySongFileCatalog>,
}

impl FilesApp {
    fn new() -> Self {
        let mut config = config_with(&[]);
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
        let store = Arc::new(InMemoryFileStore::default());
        let catalog = Arc::new(InMemorySongFileCatalog::default());
        let files_mod = FilesModule::new(store.clone(), catalog.clone(), Arc::new(clock.clone()));
        let router = build_router_with(state.clone(), file_routes::routes(&state, files_mod));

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
            store,
            catalog,
        }
    }
}

#[tokio::test]
async fn authorize_confirm_download_and_delete_round_trip() {
    let f = FilesApp::new();
    f.catalog.add_song(json!({
        "id": "s1",
        "choirId": "c1",
        "presentationId": "",
        "title": "Hymn 1",
        "status": "ativa",
        "published": true,
        "files": []
    }));
    let conductor = f.app.login_conductor("web").await;
    let chorister = f.app.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_B).await;

    // 1. Oversized rejected with 413
    let too_big = f
        .app
        .post(
            "/api/songs/s1/files/authorize",
            Some(&conductor),
            json!({
                "type": "pdf",
                "label": "PDF",
                "fileName": "big.pdf",
                "mimeType": "application/pdf",
                "sizeBytes": 5 * 1024 * 1024
            }),
        )
        .await;
    assert_eq!(too_big.status, StatusCode::PAYLOAD_TOO_LARGE);

    // 2. Opus audio rejected with 415
    let opus = f
        .app
        .post(
            "/api/songs/s1/files/authorize",
            Some(&conductor),
            json!({
                "type": "audio",
                "label": "Soprano",
                "fileName": "s.ogg",
                "mimeType": "audio/ogg",
                "sizeBytes": 1024
            }),
        )
        .await;
    assert_eq!(opus.status, StatusCode::UNSUPPORTED_MEDIA_TYPE);

    // 3. Chorister rejected with 403
    let denied = f
        .app
        .post(
            "/api/songs/s1/files/authorize",
            Some(&chorister),
            json!({
                "type": "pdf",
                "label": "PDF",
                "fileName": "ok.pdf",
                "mimeType": "application/pdf",
                "sizeBytes": 1024
            }),
        )
        .await;
    assert_eq!(denied.status, StatusCode::FORBIDDEN);

    // 4. Conductor authorizes PDF
    let auth = f
        .app
        .post(
            "/api/songs/s1/files/authorize",
            Some(&conductor),
            json!({
                "type": "pdf",
                "label": "PDF",
                "fileName": "score.pdf",
                "mimeType": "application/pdf",
                "sizeBytes": 2048
            }),
        )
        .await;
    assert_eq!(auth.status, StatusCode::OK, "{}", auth.text());
    let key = auth.json()["key"].as_str().unwrap().to_string();
    assert!(auth.json()["uploadToken"].as_str().is_some());
    assert!(auth.json()["expiresAt"].as_str().is_some());

    // Simulate direct upload to Blob
    f.store.insert_at(&key, "score.pdf", "application/pdf", vec![1u8; 2048]);

    // 5. Confirm requires Idempotency-Key and is idempotent
    let c_no_key = f
        .app
        .post("/api/songs/s1/files/confirm", Some(&conductor), json!({ "key": key }))
        .await;
    assert_eq!(c_no_key.status, StatusCode::BAD_REQUEST);

    let confirm_body = json!({ "key": key, "fileId": "fid-1" });
    let c1 = f
        .app
        .write(
            Method::POST,
            "/api/songs/s1/files/confirm",
            Some(&conductor),
            confirm_body.clone(),
            &[("idempotency-key", "idem-1")],
        )
        .await;
    assert_eq!(c1.status, StatusCode::OK, "{}", c1.text());
    assert_eq!(c1.json()["song"]["files"].as_array().unwrap().len(), 1);

    let c2 = f
        .app
        .write(
            Method::POST,
            "/api/songs/s1/files/confirm",
            Some(&conductor),
            confirm_body,
            &[("idempotency-key", "idem-1")],
        )
        .await;
    assert_eq!(c2.status, StatusCode::OK);
    assert_eq!(c2.json()["song"]["files"].as_array().unwrap().len(), 1);

    // 6. Download URL works for chorister on published song, fails without session
    let unauth = f.app.get(&format!("/api/files/{key}/url"), None).await;
    assert_eq!(unauth.status, StatusCode::UNAUTHORIZED);

    let dl = f.app.get(&format!("/api/files/{key}/url"), Some(&chorister)).await;
    assert_eq!(dl.status, StatusCode::OK, "{}", dl.text());
    assert!(dl.json()["url"].as_str().unwrap().contains(&key));

    // 7. Delete removes object and catalog record
    let del_denied = f
        .app
        .write(Method::DELETE, "/api/songs/s1/files/fid-1", Some(&chorister), json!({}), &[])
        .await;
    assert_eq!(del_denied.status, StatusCode::FORBIDDEN);

    let del = f
        .app
        .write(
            Method::DELETE,
            "/api/songs/s1/files/fid-1",
            Some(&conductor),
            json!({}),
            &[("idempotency-key", "del-1")],
        )
        .await;
    assert_eq!(del.status, StatusCode::OK, "{}", del.text());
    assert!(del.json()["song"]["files"].as_array().unwrap().is_empty());
    assert!(f.store.content(&key).is_none());
}

#[tokio::test]
async fn chorister_gets_401_for_draft_and_missing_file() {
    let f = FilesApp::new();
    f.catalog.add_song(json!({
        "id": "draft",
        "choirId": "c1",
        "presentationId": "",
        "title": "Draft",
        "status": "rascunho",
        "published": false,
        "files": [{
            "id": "fd", "songId": "draft", "type": "pdf", "label": "PDF",
            "fileName": "d.pdf", "storageKey": "draft--1.pdf", "mimeType": "application/pdf",
            "sizeBytes": 10, "active": true
        }]
    }));
    f.store.insert_at("draft--1.pdf", "d.pdf", "application/pdf", vec![0u8; 10]);

    let chorister = f.app.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_B).await;
    let r_draft = f.app.get("/api/files/draft--1.pdf/url", Some(&chorister)).await;
    let r_miss = f.app.get("/api/files/missing--1.pdf/url", Some(&chorister)).await;
    assert_eq!(r_draft.status, StatusCode::UNAUTHORIZED);
    assert_eq!(r_miss.status, StatusCode::UNAUTHORIZED);
    assert_eq!(r_draft.json(), r_miss.json());
}
