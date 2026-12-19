mod common;
mod files_support;

use std::sync::Arc;

use api::application::clock::FakeClock;
use api::di::files::FilesModule;
use api::infrastructure::memory_files::{InMemoryFileStore, InMemorySongFileCatalog};
use api::presentation::handlers::files;
use api::presentation::router::build_router_with;
use axum::body::Body;
use axum::http::{header, Method, Request, StatusCode};
use common::*;
use files_support::*;
use serde_json::{json, Value};
use tower::util::ServiceExt;

const MIB: usize = 1024 * 1024;

struct FilesApp {
    base: TestApp,
    router: axum::Router,
    store: Arc<InMemoryFileStore>,
    catalog: Arc<InMemorySongFileCatalog>,
}

impl FilesApp {
    fn new() -> Self {
        let base = TestApp::new();
        let store = Arc::new(InMemoryFileStore::default());
        let catalog = Arc::new(InMemorySongFileCatalog::default());
        let clock = FakeClock::new(start_time());
        let module = FilesModule::new(store.clone(), catalog.clone(), Arc::new(clock));
        let router = build_router_with(base.state.clone(), files::routes(&base.state, module));
        Self { base, router, store, catalog }
    }

    async fn send(&self, request: Request<Body>) -> Response {
        let response = self.router.clone().oneshot(request).await.unwrap();
        let (parts, body) = response.into_parts();
        let body = axum::body::to_bytes(body, usize::MAX).await.unwrap();
        Response { status: parts.status, headers: parts.headers, body }
    }

    async fn get(&self, key: &str, cookie: Option<&str>, range: Option<&str>) -> Response {
        let mut b = Request::builder().method(Method::GET).uri(format!("/api/files/{key}"));
        if let Some(c) = cookie {
            b = b.header(header::COOKIE, c);
        }
        if let Some(r) = range {
            b = b.header(header::RANGE, r);
        }
        self.send(b.body(Body::empty()).unwrap()).await
    }

    async fn upload(&self, song_id: &str, cookie: Option<&str>, idem: Option<&str>, parts: &[Part]) -> Response {
        let (content_type, body) = multipart_body(parts);
        self.upload_raw(song_id, cookie, idem, &content_type, body, &[]).await
    }

    async fn upload_raw(
        &self,
        song_id: &str,
        cookie: Option<&str>,
        idem: Option<&str>,
        content_type: &str,
        body: Vec<u8>,
        extra: &[(&str, &str)],
    ) -> Response {
        let mut b = Request::builder()
            .method(Method::POST)
            .uri(format!("/api/songs/{song_id}/files"))
            .header(header::ORIGIN, APP_URL)
            .header(header::CONTENT_TYPE, content_type);
        if let Some(c) = cookie {
            b = b.header(header::COOKIE, c);
        }
        if let Some(k) = idem {
            b = b.header("idempotency-key", k);
        }
        for (k, v) in extra {
            b = b.header(*k, *v);
        }
        self.send(b.body(Body::from(body)).unwrap()).await
    }

    fn add_song(&self, id: &str) {
        self.catalog.add_song(json!({
            "id": id, "choirId": "c1", "presentationId": "", "title": "Amazing Grace",
            "status": "ativa", "published": true, "deleteAt": null, "files": [],
            "createdAt": "2026-01-01T00:00:00.000Z", "updatedAt": "2026-01-01T00:00:00.000Z"
        }));
    }

    /// Stores a PDF and links it as the active file of a readable song.
    fn add_song_with_file(&self, song: Value, content: Vec<u8>) -> String {
        let key = self.store.insert("Amazing Grace.pdf", "application/pdf", content);
        let mut song = song;
        song["files"] = json!([{"id": "f1", "songId": song["id"], "type": "pdf", "label": "PDF",
            "storageKey": key, "active": true, "fileName": "Amazing Grace.pdf"}]);
        self.catalog.add_song(song);
        key
    }
}

// ============================ GET /api/files/{key} ============================

#[tokio::test]
async fn get_without_session_is_401() {
    let app = FilesApp::new();
    let key = app.store.insert("a.pdf", "application/pdf", sample(10));
    let r = app.get(&key, None, None).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn get_as_conductor_returns_200_with_headers_and_body() {
    let app = FilesApp::new();
    let cookie = app.base.login_conductor("web").await;
    let content = sample(5000);
    let key = app.add_song_with_file(json!({"id": "s1", "choirId": "c1", "status": "ativa"}), content.clone());
    let r = app.get(&key, Some(&cookie), None).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.body.as_ref(), content.as_slice());
    assert_eq!(r.header("content-type").as_deref(), Some("application/pdf"));
    assert_eq!(r.header("accept-ranges").as_deref(), Some("bytes"));
    assert_eq!(r.header("content-length").as_deref(), Some("5000"));
    assert_eq!(r.header("cache-control").as_deref(), Some("private, no-store"));
    assert_eq!(r.header("x-content-type-options").as_deref(), Some("nosniff"));
    assert_eq!(r.header("content-disposition").as_deref(), Some("inline; filename*=UTF-8''Amazing%20Grace.pdf"));
}

#[tokio::test]
async fn get_range_cases() {
    let app = FilesApp::new();
    let cookie = app.base.login_conductor("web").await;
    let content = sample(3000);
    let key = app.add_song_with_file(json!({"id": "s1", "choirId": "c1", "status": "ativa"}), content.clone());

    let r = app.get(&key, Some(&cookie), Some("bytes=0-99")).await;
    assert_eq!(r.status, StatusCode::PARTIAL_CONTENT);
    assert_eq!(r.body.as_ref(), &content[0..100]);
    assert_eq!(r.header("content-range").as_deref(), Some("bytes 0-99/3000"));
    assert_eq!(r.header("content-length").as_deref(), Some("100"));

    let r = app.get(&key, Some(&cookie), Some("bytes=-50")).await;
    assert_eq!(r.status, StatusCode::PARTIAL_CONTENT);
    assert_eq!(r.body.as_ref(), &content[2950..]);
    assert_eq!(r.header("content-range").as_deref(), Some("bytes 2950-2999/3000"));

    let r = app.get(&key, Some(&cookie), Some("bytes=2000-")).await;
    assert_eq!(r.status, StatusCode::PARTIAL_CONTENT);
    assert_eq!(r.body.as_ref(), &content[2000..]);
    assert_eq!(r.header("content-range").as_deref(), Some("bytes 2000-2999/3000"));

    let r = app.get(&key, Some(&cookie), Some("bytes=999999999-")).await;
    assert_eq!(r.status, StatusCode::RANGE_NOT_SATISFIABLE);
    assert_eq!(r.header("content-range").as_deref(), Some("bytes */3000"));
    assert!(r.body.is_empty());

    // a malformed header is ignored: the whole file
    let r = app.get(&key, Some(&cookie), Some("bytes=abc")).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.body.len(), 3000);
}

#[tokio::test]
async fn get_conductor_with_unknown_or_malformed_key_is_404() {
    let app = FilesApp::new();
    let cookie = app.base.login_conductor("web").await;
    let unknown = app.get("0123456789abcdef01234567", Some(&cookie), None).await;
    assert_eq!(unknown.status, StatusCode::NOT_FOUND);
    let malformed = app.get("abc", Some(&cookie), None).await;
    assert_eq!(malformed.status, StatusCode::NOT_FOUND);
    let traversal = app.get("..%2F..%2Fetc%2Fpasswd", Some(&cookie), None).await;
    assert_eq!(traversal.status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn get_chorister_reads_a_file_of_an_active_song() {
    let app = FilesApp::new();
    let cookie = app.base.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    let key = app.add_song_with_file(json!({"id": "s1", "choirId": "c1", "status": "ativa"}), sample(300));
    let r = app.get(&key, Some(&cookie), Some("bytes=0-99")).await;
    assert_eq!(r.status, StatusCode::PARTIAL_CONTENT);
    assert_eq!(r.body.len(), 100);
}

#[tokio::test]
async fn get_chorister_blocked_and_unknown_keys_get_the_same_401() {
    let app = FilesApp::new();
    let cookie = app.base.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    let trashed = app.add_song_with_file(
        json!({"id": "s1", "choirId": "c1", "status": "ativa", "deleteAt": "2026-12-01T00:00:00.000Z"}),
        sample(10),
    );
    let draft = app.add_song_with_file(json!({"id": "s2", "choirId": "c1", "status": "rascunho"}), sample(10));
    // a stored file that no song references
    let orphan = app.store.insert("o.pdf", "application/pdf", sample(10));

    let blocked = app.get(&trashed, Some(&cookie), None).await;
    assert_eq!(blocked.status, StatusCode::UNAUTHORIZED);
    for key in [draft.as_str(), orphan.as_str(), "0123456789abcdef01234567", "abc"] {
        let r = app.get(key, Some(&cookie), None).await;
        assert_eq!(r.status, StatusCode::UNAUTHORIZED, "{key}");
        assert_eq!(r.body, blocked.body, "same body for {key}");
    }
}

#[tokio::test]
async fn get_chorister_cannot_read_a_replaced_file() {
    let app = FilesApp::new();
    let cookie = app.base.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    let key = app.store.insert("old.pdf", "application/pdf", sample(10));
    app.catalog.add_song(json!({"id": "s1", "choirId": "c1", "status": "ativa",
        "files": [{"id": "f1", "storageKey": key, "active": false}]}));
    assert_eq!(app.get(&key, Some(&cookie), None).await.status, StatusCode::UNAUTHORIZED);
    // the conductor still reads it
    let conductor = app.base.login_conductor("web").await;
    assert_eq!(app.get(&key, Some(&conductor), None).await.status, StatusCode::OK);
}

#[tokio::test]
async fn get_conductor_in_chorister_mode_is_treated_as_chorister() {
    let app = FilesApp::new();
    let cookie = app.base.login_conductor("web").await;
    let switch = Request::builder()
        .method(Method::POST)
        .uri("/api/auth/mode")
        .header(header::ORIGIN, APP_URL)
        .header(header::CONTENT_TYPE, "application/json")
        .header(header::COOKIE, &cookie)
        .body(Body::from(json!({"mode": "chorister"}).to_string()))
        .unwrap();
    assert_eq!(app.send(switch).await.status, StatusCode::OK);
    let orphan = app.store.insert("o.pdf", "application/pdf", sample(10));
    assert_eq!(app.get(&orphan, Some(&cookie), None).await.status, StatusCode::UNAUTHORIZED);
}

// ====================== POST /api/songs/{id}/files ======================

#[tokio::test]
async fn upload_pdf_returns_201_with_the_updated_song() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let content = sample(2048);
    let r = app.upload("s1", Some(&cookie), Some("k-1"), &pdf_parts("Amazing Grace.pdf", content.clone())).await;
    assert_eq!(r.status, StatusCode::CREATED, "{}", r.text());
    let song = &r.json()["song"];
    assert_eq!(song["id"], "s1");
    let f = &song["files"][0];
    assert_eq!(f["fileName"], "Amazing Grace.pdf");
    assert_eq!(f["type"], "pdf");
    assert_eq!(f["label"], "PDF");
    assert_eq!(f["mimeType"], "application/pdf");
    assert_eq!(f["sizeBytes"], 2048);
    assert_eq!(f["active"], true);
    assert_eq!(f["version"], 1);
    assert_eq!(f["uploadedAt"], "2027-01-15T08:00:00.000Z");
    let key = f["storageKey"].as_str().unwrap();
    assert_eq!(app.store.content(key).unwrap().as_ref(), content.as_slice());
    // the stored copy is served back
    assert_eq!(app.get(key, Some(&cookie), None).await.body.as_ref(), content.as_slice());
}

#[tokio::test]
async fn upload_audio_keeps_declared_media_type_voice_and_duration() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let parts = vec![
        text("type", "audio"),
        text("label", "Soprano"),
        text("voiceId", "v-soprano"),
        text("durationSec", "123.6"),
        file("soprano.opus", "audio/ogg; codecs=opus", sample(900)),
    ];
    let r = app.upload("s1", Some(&cookie), Some("k-a"), &parts).await;
    assert_eq!(r.status, StatusCode::CREATED, "{}", r.text());
    let f = &r.json()["song"]["files"][0];
    assert_eq!(f["type"], "audio");
    assert_eq!(f["label"], "Soprano");
    assert_eq!(f["voiceId"], "v-soprano");
    assert_eq!(f["durationSec"], 124);
    assert_eq!(f["mimeType"], "audio/ogg; codecs=opus");
}

#[tokio::test]
async fn upload_without_session_is_401_and_stores_nothing() {
    let app = FilesApp::new();
    app.add_song("s1");
    let r = app.upload("s1", None, Some("k-1"), &pdf_parts("a.pdf", sample(10))).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_as_chorister_is_403_and_stores_nothing() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    let r = app.upload("s1", Some(&cookie), Some("k-1"), &pdf_parts("a.pdf", sample(10))).await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_of_11_mib_is_413_and_nothing_is_stored() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let r = app.upload("s1", Some(&cookie), Some("k-big"), &pdf_parts("big.pdf", vec![b'%'; 11 * MIB])).await;
    assert_eq!(r.status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(app.store.put_count(), 0);
    assert!(app.catalog.song("s1").unwrap()["files"].as_array().unwrap().is_empty());
}

#[tokio::test]
async fn upload_of_one_byte_over_the_limit_is_413_and_exactly_10_mib_is_accepted() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let over = app.upload("s1", Some(&cookie), Some("k-over"), &pdf_parts("a.pdf", vec![b'%'; 10 * MIB + 1])).await;
    assert_eq!(over.status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(app.store.put_count(), 0);
    let exact = app.upload("s1", Some(&cookie), Some("k-exact"), &pdf_parts("a.pdf", vec![b'%'; 10 * MIB])).await;
    assert_eq!(exact.status, StatusCode::CREATED);
    assert_eq!(app.store.put_count(), 1);
}

#[tokio::test]
async fn upload_of_11_mib_audio_is_413_too() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let parts = vec![text("type", "audio"), text("label", "Full"), file("a.mp3", "audio/mpeg", vec![1; 11 * MIB])];
    let r = app.upload("s1", Some(&cookie), Some("k-big-a"), &parts).await;
    assert_eq!(r.status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_declaring_a_huge_body_is_413_before_anything_is_read() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let (content_type, body) = multipart_body(&pdf_parts("a.pdf", sample(10)));
    let declared = (40 * MIB).to_string();
    let r = app
        .upload_raw("s1", Some(&cookie), Some("k-cl"), &content_type, body, &[("content-length", declared.as_str())])
        .await;
    assert_eq!(r.status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_over_the_idempotency_buffer_is_413() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let r = app.upload("s1", Some(&cookie), Some("k-huge"), &pdf_parts("a.pdf", vec![b'%'; 17 * MIB])).await;
    assert_eq!(r.status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_with_invalid_type_is_400() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let parts = vec![text("type", "video"), text("label", "x"), file("a.pdf", "application/pdf", sample(10))];
    let r = app.upload("s1", Some(&cookie), Some("k-1"), &parts).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json()["error"], "File type must be 'pdf' or 'audio'");
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_with_a_media_type_outside_the_allowlist_is_415() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let html_as_pdf = vec![text("type", "pdf"), text("label", "PDF"), file("a.pdf", "text/html", b"<script>".to_vec())];
    let r = app.upload("s1", Some(&cookie), Some("k-1"), &html_as_pdf).await;
    assert_eq!(r.status, StatusCode::UNSUPPORTED_MEDIA_TYPE);
    let exe_as_audio = vec![text("type", "audio"), text("label", "Full"), file("a.mp3", "application/x-msdownload", vec![1; 10])];
    let r = app.upload("s1", Some(&cookie), Some("k-2"), &exe_as_audio).await;
    assert_eq!(r.status, StatusCode::UNSUPPORTED_MEDIA_TYPE);
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_with_path_traversal_name_is_stored_with_a_safe_name() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let r = app.upload("s1", Some(&cookie), Some("k-1"), &pdf_parts("../../x.pdf", sample(64))).await;
    assert_eq!(r.status, StatusCode::CREATED, "{}", r.text());
    let f = &r.json()["song"]["files"][0];
    assert_eq!(f["fileName"], "x.pdf");
    let key = f["storageKey"].as_str().unwrap();
    let meta = {
        let conductor = app.get(key, Some(&cookie), None).await;
        conductor.header("content-disposition").unwrap()
    };
    assert_eq!(meta, "inline; filename*=UTF-8''x.pdf");
}

#[tokio::test]
async fn upload_with_an_unusable_name_is_400() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    for (i, name) in ["..", "dir/", ""].into_iter().enumerate() {
        let r = app.upload("s1", Some(&cookie), Some(&format!("k-{i}")), &pdf_parts(name, sample(10))).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{name:?}");
        assert_eq!(r.json()["error"], "File name is required");
    }
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_validation_errors_are_400_and_store_nothing() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let cases: Vec<(&str, Vec<Part>, &str)> = vec![
        ("no file", vec![text("type", "pdf"), text("label", "PDF")], "File is required"),
        (
            "empty file",
            pdf_parts("a.pdf", Vec::new()),
            "File is empty",
        ),
        (
            "bad replace",
            vec![text("type", "pdf"), text("label", "PDF"), text("replace", "all"), file("a.pdf", "application/pdf", sample(5))],
            "Replace mode must be 'slot' or 'same-name'",
        ),
        (
            "audio without label",
            vec![text("type", "audio"), file("a.mp3", "audio/mpeg", sample(5))],
            "File label is required",
        ),
        (
            "text part named file",
            vec![text("type", "pdf"), text("label", "PDF"), text("file", "not a blob")],
            "File is required",
        ),
    ];
    for (i, (name, parts, error)) in cases.into_iter().enumerate() {
        let r = app.upload("s1", Some(&cookie), Some(&format!("k-{i}")), &parts).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{name}: {}", r.text());
        assert_eq!(r.json()["error"], error, "{name}");
    }
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_that_is_not_multipart_is_400() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let r = app.upload_raw("s1", Some(&cookie), Some("k-1"), "application/json", b"{}".to_vec(), &[]).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json()["error"], "Invalid multipart payload");
}

#[tokio::test]
async fn upload_without_idempotency_key_is_400() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let r = app.upload("s1", Some(&cookie), None, &pdf_parts("a.pdf", sample(10))).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json()["error"], "Idempotency-Key header is required");
    assert_eq!(app.store.put_count(), 0);
}

#[tokio::test]
async fn upload_to_an_unknown_song_is_404_and_the_stored_copy_is_discarded() {
    let app = FilesApp::new();
    let cookie = app.base.login_conductor("web").await;
    let r = app.upload("nope", Some(&cookie), Some("k-1"), &pdf_parts("a.pdf", sample(10))).await;
    assert_eq!(r.status, StatusCode::NOT_FOUND);
    assert_eq!(r.json()["error"], "Song not found: nope");
    assert!(app.store.is_empty(), "orphan file must be deleted");
}

#[tokio::test]
async fn upload_to_a_trashed_song_is_404_and_the_stored_copy_is_discarded() {
    let app = FilesApp::new();
    app.catalog.add_song(json!({"id": "s1", "choirId": "c1", "deleteAt": "2026-12-01T00:00:00.000Z", "files": []}));
    let cookie = app.base.login_conductor("web").await;
    let r = app.upload("s1", Some(&cookie), Some("k-1"), &pdf_parts("a.pdf", sample(10))).await;
    assert_eq!(r.status, StatusCode::NOT_FOUND);
    assert!(app.store.is_empty());
}

#[tokio::test]
async fn same_idempotency_key_does_not_store_twice() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let parts = pdf_parts("a.pdf", sample(300));
    let first = app.upload("s1", Some(&cookie), Some("same-key"), &parts).await;
    let second = app.upload("s1", Some(&cookie), Some("same-key"), &parts).await;
    assert_eq!(first.status, StatusCode::CREATED);
    assert_eq!(second.status, StatusCode::CREATED);
    assert_eq!(first.body, second.body);
    assert_eq!(second.header("idempotent-replay").as_deref(), Some("true"));
    assert_eq!(app.store.put_count(), 1);
    assert_eq!(app.catalog.song("s1").unwrap()["files"].as_array().unwrap().len(), 1);
}

#[tokio::test]
async fn same_idempotency_key_with_another_file_is_422() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    app.upload("s1", Some(&cookie), Some("k"), &pdf_parts("a.pdf", sample(300))).await;
    let r = app.upload("s1", Some(&cookie), Some("k"), &pdf_parts("a.pdf", sample(301))).await;
    assert_eq!(r.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(app.store.put_count(), 1);
}

#[tokio::test]
async fn failed_upload_releases_the_key_so_the_client_can_retry() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let bad = app.upload("s1", Some(&cookie), Some("retry"), &[text("type", "pdf")]).await;
    assert_eq!(bad.status, StatusCode::BAD_REQUEST);
    let ok = app.upload("s1", Some(&cookie), Some("retry"), &pdf_parts("a.pdf", sample(10))).await;
    // another body with the released key is a fresh request, not a 422
    assert_eq!(ok.status, StatusCode::CREATED, "{}", ok.text());
}

#[tokio::test]
async fn replacing_the_slot_creates_a_new_record_and_keeps_the_song_id() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let first = app.upload("s1", Some(&cookie), Some("k1"), &pdf_parts("v1.pdf", sample(100))).await;
    let second = app.upload("s1", Some(&cookie), Some("k2"), &pdf_parts("v2.pdf", sample(200))).await;
    assert_eq!(second.status, StatusCode::CREATED);
    let song = &second.json()["song"];
    assert_eq!(song["id"], "s1");
    let files = song["files"].as_array().unwrap();
    assert_eq!(files.len(), 2);
    assert_eq!(files[0]["active"], false);
    assert_eq!(files[1]["active"], true);
    assert_eq!(files[1]["version"], 2);
    assert_ne!(files[0]["storageKey"], files[1]["storageKey"]);
    assert_ne!(files[0]["id"], files[1]["id"]);
    assert_eq!(first.json()["song"]["id"], song["id"]);
    // the first copy stays in the store (the conductor can still read it)
    assert_eq!(app.store.len(), 2);
}

#[tokio::test]
async fn replace_same_name_only_deactivates_a_file_with_the_same_name() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let audio = |name: &'static str| {
        vec![
            text("type", "audio"),
            text("label", "Full"),
            text("replace", "same-name"),
            file(name, "audio/mpeg", sample(50)),
        ]
    };
    app.upload("s1", Some(&cookie), Some("k1"), &audio("a.mp3")).await;
    app.upload("s1", Some(&cookie), Some("k2"), &audio("b.mp3")).await;
    let r = app.upload("s1", Some(&cookie), Some("k3"), &audio("a.mp3")).await;
    let files = r.json()["song"]["files"].as_array().unwrap().clone();
    assert_eq!(files.len(), 3);
    assert_eq!(files[0]["active"], false, "first a.mp3 replaced");
    assert_eq!(files[1]["active"], true, "b.mp3 untouched");
    assert_eq!(files[2]["active"], true);
    assert_eq!(files[2]["version"], 2);
}

#[tokio::test]
async fn retry_with_the_same_file_id_keeps_the_first_copy_only() {
    let app = FilesApp::new();
    app.add_song("s1");
    let cookie = app.base.login_conductor("web").await;
    let parts = || {
        vec![text("type", "pdf"), text("label", "PDF"), text("fileId", "job-1-track-1"), file("a.pdf", "application/pdf", sample(40))]
    };
    let first = app.upload("s1", Some(&cookie), Some("k1"), &parts()).await;
    // a client that lost the response retries with a new Idempotency-Key
    let second = app.upload("s1", Some(&cookie), Some("k2"), &parts()).await;
    assert_eq!(first.status, StatusCode::CREATED);
    assert_eq!(second.status, StatusCode::CREATED);
    assert_eq!(second.json()["song"]["files"].as_array().unwrap().len(), 1);
    assert_eq!(app.store.len(), 1, "the second copy is discarded");
}
