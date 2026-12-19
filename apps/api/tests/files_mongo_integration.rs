//! File routes against a real MongoDB with GridFS (Testcontainers). Needs Docker.

mod common;
mod files_support;

use std::sync::Arc;

use api::application::clock::FakeClock;
use api::application::file_store::{FileStore, NewSongFile, SongFileCatalog};
use api::di::files::FilesModule;
use api::di::Ports;
use api::domain::files::{ByteRange, ReplaceMode};
use api::infrastructure::memory::InMemorySessionRepository;
use api::infrastructure::mongo::{
    self, GridFsFileStore, MongoIdempotencyStore, MongoRateLimitStore, MongoSessionRepository, MongoSongFileCatalog,
};
use api::presentation::handlers::files;
use api::presentation::router::build_router_with;
use axum::body::{Body, Bytes};
use axum::http::{header, Method, Request, StatusCode};
use common::*;
use files_support::*;
use futures_util::StreamExt;
use mongodb::bson::{doc, Document};
use mongodb::Database;
use testcontainers::runners::AsyncRunner;
use testcontainers::{ContainerAsync, ImageExt};
use testcontainers_modules::mongo::Mongo;
use tower::util::ServiceExt;

const MIB: usize = 1024 * 1024;
/// GridFS default chunk size of the driver: 255 KiB.
const CHUNK: usize = 255 * 1024;

struct Env {
    _container: ContainerAsync<Mongo>,
    db: Database,
}

async fn start_mongo() -> Env {
    let container = Mongo::default().with_tag("7").start().await.expect("start mongo (is Docker running?)");
    let port = container.get_host_port_ipv4(27017).await.unwrap();
    let uri = format!("mongodb://127.0.0.1:{port}/choirmember_files_test");
    let db = mongo::connect(&uri).await.expect("connect");
    mongo::ensure_indexes(&db).await.expect("indexes");
    Env { _container: container, db }
}

async fn collect(stream: api::application::file_store::ByteStream) -> Vec<u8> {
    let mut out = Vec::new();
    let mut stream = stream;
    while let Some(piece) = stream.next().await {
        out.extend_from_slice(&piece.expect("stream piece"));
    }
    out
}

/// Bytes that never repeat over a chunk, so a wrong offset is detected.
fn pseudo_random(len: usize) -> Vec<u8> {
    let mut state: u64 = 0x9E37_79B9_7F4A_7C15;
    (0..len)
        .map(|_| {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            (state >> 32) as u8
        })
        .collect()
}

async fn count(db: &Database, collection: &str) -> u64 {
    db.collection::<Document>(collection).count_documents(doc! {}).await.unwrap()
}

fn new_file(id: &str, song_id: &str, label: &str, name: &str, key: &str) -> NewSongFile {
    NewSongFile {
        id: id.into(),
        song_id: song_id.into(),
        kind: "pdf".into(),
        label: label.into(),
        voice_id: None,
        file_name: name.into(),
        storage_key: key.into(),
        mime_type: "application/pdf".into(),
        size_bytes: 10,
        duration_sec: None,
        uploaded_at: "2026-12-18T10:00:00.000Z".into(),
    }
}

// ------------------------------------------------------------- GridFS

#[tokio::test]
async fn gridfs_round_trip_and_exact_byte_ranges_on_a_1_mib_file() {
    let env = start_mongo().await;
    let store = GridFsFileStore::new(&env.db);
    let content = pseudo_random(MIB);

    let stored = store.put("Amazing Grace.pdf", "application/pdf", Bytes::from(content.clone())).await.unwrap();
    assert_eq!(stored.size, MIB as u64);
    assert_eq!(stored.key.len(), 24);

    let meta = store.stat(&stored.key).await.unwrap().expect("meta");
    assert_eq!(meta.file_name, "Amazing Grace.pdf");
    assert_eq!(meta.mime_type, "application/pdf");
    assert_eq!(meta.size, MIB as u64);

    // metadata is written like the legacy Node code: { mimeType }
    let raw = env.db.collection::<Document>("fs.files").find_one(doc! {}).await.unwrap().unwrap();
    assert_eq!(raw.get_document("metadata").unwrap().get_str("mimeType").unwrap(), "application/pdf");
    assert_eq!(raw.get_str("filename").unwrap(), "Amazing Grace.pdf");

    let whole = collect(store.read(&stored.key, None).await.unwrap().unwrap()).await;
    assert_eq!(whole, content, "full read");

    let ranges = [
        (0, 0),
        (0, 99),
        (500_000, 500_099),
        (CHUNK as u64 - 1, CHUNK as u64),               // crosses the first chunk boundary
        (CHUNK as u64, CHUNK as u64 + 10),               // starts exactly on a chunk
        (CHUNK as u64 - 1, CHUNK as u64 - 1),            // last byte of a chunk
        (100_000, 700_000),                              // many chunks
        (MIB as u64 - 100, MIB as u64 - 1),              // tail (partial last chunk)
        (MIB as u64 - 1, MIB as u64 - 1),                // very last byte
        (0, MIB as u64 - 1),                             // everything through the range path
    ];
    for (start, end) in ranges {
        let got = collect(store.read(&stored.key, Some(ByteRange { start, end })).await.unwrap().unwrap()).await;
        assert_eq!(got.len() as u64, end - start + 1, "length of {start}-{end}");
        assert_eq!(got, content[start as usize..=end as usize], "bytes of {start}-{end}");
    }

    store.delete(&stored.key).await.unwrap();
    assert_eq!(count(&env.db, "fs.files").await, 0);
    assert_eq!(count(&env.db, "fs.chunks").await, 0);
    assert!(store.stat(&stored.key).await.unwrap().is_none());
    assert!(store.read(&stored.key, None).await.unwrap().is_none());
    store.delete(&stored.key).await.unwrap(); // idempotent
}

#[tokio::test]
async fn gridfs_ignores_malformed_and_unknown_keys() {
    let env = start_mongo().await;
    let store = GridFsFileStore::new(&env.db);
    for key in ["abc", "", "../../x", "0123456789abcdef01234567"] {
        assert!(store.stat(key).await.unwrap().is_none(), "{key:?}");
        assert!(store.read(key, None).await.unwrap().is_none(), "{key:?}");
        store.delete(key).await.unwrap();
    }
}

#[tokio::test]
async fn gridfs_reads_files_written_by_the_legacy_without_mime_metadata() {
    let env = start_mongo().await;
    let store = GridFsFileStore::new(&env.db);
    let stored = store.put("a.bin", "audio/mpeg", Bytes::from_static(b"hello")).await.unwrap();
    env.db
        .collection::<Document>("fs.files")
        .update_one(doc! {}, doc! { "$unset": { "metadata": "" } })
        .await
        .unwrap();
    let meta = store.stat(&stored.key).await.unwrap().unwrap();
    assert_eq!(meta.mime_type, "application/octet-stream");
}

// ----------------------------------------------------------- catalog

#[tokio::test]
async fn catalog_attach_pipeline_replaces_versions_and_deduplicates() {
    let env = start_mongo().await;
    let catalog = MongoSongFileCatalog::new(&env.db);
    let songs = env.db.collection::<Document>("songs");
    songs
        .insert_one(doc! { "id": "s1", "choirId": "c1", "presentationId": "", "title": "Amazing Grace", "status": "ativa",
            "files": [ { "id": "old", "type": "pdf", "label": "PDF", "fileName": "old.pdf", "storageKey": "k0", "active": true } ] })
        .await
        .unwrap();

    let a = catalog
        .attach_file("s1", &new_file("f1", "s1", "PDF", "a.pdf", "k1"), ReplaceMode::Slot, "2026-12-18T10:00:00.000Z")
        .await
        .unwrap()
        .unwrap();
    assert!(a.attached);
    let files = a.song["files"].as_array().unwrap().clone();
    assert_eq!(files.len(), 2);
    assert_eq!(files[0]["active"], false, "legacy file without version is replaced");
    assert_eq!(files[1]["id"], "f1");
    assert_eq!(files[1]["active"], true);
    assert_eq!(files[1]["version"], 2, "legacy file without version counts as 1");
    assert_eq!(a.song["updatedAt"], "2026-12-18T10:00:00.000Z");
    assert!(a.song.get("_id").is_none());

    let b = catalog
        .attach_file("s1", &new_file("f2", "s1", "PDF", "b.pdf", "k2"), ReplaceMode::Slot, "2026-12-18T11:00:00.000Z")
        .await
        .unwrap()
        .unwrap();
    assert_eq!(b.song["files"][2]["version"], 3);
    assert_eq!(b.song["files"][1]["active"], false);

    // another label is untouched by `slot`
    let c = catalog
        .attach_file("s1", &new_file("f3", "s1", "Other", "c.pdf", "k3"), ReplaceMode::Slot, "2026-12-18T11:30:00.000Z")
        .await
        .unwrap()
        .unwrap();
    assert_eq!(c.song["files"][2]["active"], true);
    assert_eq!(c.song["files"][3]["version"], 1);

    // same file id: not attached again
    let again = catalog
        .attach_file("s1", &new_file("f3", "s1", "Other", "c2.pdf", "k4"), ReplaceMode::Slot, "2026-12-18T12:00:00.000Z")
        .await
        .unwrap()
        .unwrap();
    assert!(!again.attached);
    assert_eq!(again.song["files"].as_array().unwrap().len(), 4);

    // `same-name` only touches the same file name
    let d = catalog
        .attach_file("s1", &new_file("f4", "s1", "Other", "z.pdf", "k5"), ReplaceMode::SameName, "2026-12-18T12:30:00.000Z")
        .await
        .unwrap()
        .unwrap();
    assert_eq!(d.song["files"][3]["active"], true, "c.pdf stays active");
    assert_eq!(d.song["files"][4]["version"], 1);

    // access lookup sees only active keys
    assert!(catalog.find_song_by_active_file_key("k3").await.unwrap().is_some());
    assert!(catalog.find_song_by_active_file_key("k1").await.unwrap().is_none(), "k1 was replaced");
    assert!(catalog.find_song_by_active_file_key("nope").await.unwrap().is_none());
}

#[tokio::test]
async fn catalog_refuses_unknown_and_trashed_songs() {
    let env = start_mongo().await;
    let catalog = MongoSongFileCatalog::new(&env.db);
    env.db
        .collection::<Document>("songs")
        .insert_one(doc! { "id": "t1", "choirId": "c1", "deleteAt": "2026-12-01T00:00:00.000Z", "files": [] })
        .await
        .unwrap();
    let file = new_file("f1", "t1", "PDF", "a.pdf", "k1");
    assert!(catalog.attach_file("t1", &file, ReplaceMode::Slot, "now").await.unwrap().is_none());
    assert!(catalog.attach_file("missing", &file, ReplaceMode::Slot, "now").await.unwrap().is_none());
}

// -------------------------------------------------------- full stack

struct MongoFilesApp {
    base: TestApp,
    router: axum::Router,
    db: Database,
}

impl MongoFilesApp {
    fn new(db: &Database) -> Self {
        let clock = FakeClock::new(start_time());
        let ports = Ports {
            sessions: Arc::new(MongoSessionRepository::new(db)),
            rate_limits: Arc::new(MongoRateLimitStore::new(db)),
            idempotency: Arc::new(MongoIdempotencyStore::new(db)),
            clock: Arc::new(clock.clone()),
        };
        let base = TestApp::with_ports(config_with(&[]), clock, Arc::new(InMemorySessionRepository::default()), ports);
        let router = build_router_with(base.state.clone(), files::routes(&base.state, FilesModule::with_mongo(db)));
        Self { base, router, db: db.clone() }
    }

    async fn send(&self, request: Request<Body>) -> Response {
        let response = self.router.clone().oneshot(request).await.unwrap();
        let (parts, body) = response.into_parts();
        let body = axum::body::to_bytes(body, usize::MAX).await.unwrap();
        Response { status: parts.status, headers: parts.headers, body }
    }

    async fn upload(&self, song_id: &str, cookie: &str, idem: &str, parts: &[Part]) -> Response {
        let (content_type, body) = multipart_body(parts);
        let request = Request::builder()
            .method(Method::POST)
            .uri(format!("/api/songs/{song_id}/files"))
            .header(header::ORIGIN, APP_URL)
            .header(header::CONTENT_TYPE, content_type)
            .header(header::COOKIE, cookie)
            .header("idempotency-key", idem)
            .body(Body::from(body))
            .unwrap();
        self.send(request).await
    }

    async fn get(&self, key: &str, cookie: &str, range: Option<&str>) -> Response {
        let mut b = Request::builder().method(Method::GET).uri(format!("/api/files/{key}")).header(header::COOKIE, cookie);
        if let Some(r) = range {
            b = b.header(header::RANGE, r);
        }
        self.send(b.body(Body::empty()).unwrap()).await
    }

    async fn insert_song(&self, id: &str) {
        self.db
            .collection::<Document>("songs")
            .insert_one(doc! { "id": id, "choirId": "c1", "presentationId": "", "title": id, "status": "ativa",
                "published": true, "deleteAt": mongodb::bson::Bson::Null, "files": [] })
            .await
            .unwrap();
    }
}

#[tokio::test]
async fn upload_then_serve_a_range_through_http_on_real_gridfs() {
    let env = start_mongo().await;
    let app = MongoFilesApp::new(&env.db);
    app.insert_song("s1").await;
    let conductor = app.base.login_conductor("web").await;
    let content = pseudo_random(MIB);

    let r = app.upload("s1", &conductor, "idem-1", &pdf_parts("Amazing Grace.pdf", content.clone())).await;
    assert_eq!(r.status, StatusCode::CREATED, "{}", r.text());
    let file = r.json()["song"]["files"][0].clone();
    assert_eq!(file["sizeBytes"], MIB);
    let key = file["storageKey"].as_str().unwrap().to_string();

    // the song document in MongoDB holds the file
    let stored = env.db.collection::<Document>("songs").find_one(doc! { "id": "s1" }).await.unwrap().unwrap();
    assert_eq!(stored.get_array("files").unwrap().len(), 1);

    let whole = app.get(&key, &conductor, None).await;
    assert_eq!(whole.status, StatusCode::OK);
    assert_eq!(whole.body.as_ref(), content.as_slice());

    let middle = app.get(&key, &conductor, Some("bytes=300000-300099")).await;
    assert_eq!(middle.status, StatusCode::PARTIAL_CONTENT);
    assert_eq!(middle.header("content-range").as_deref(), Some("bytes 300000-300099/1048576"));
    assert_eq!(middle.body.as_ref(), &content[300_000..=300_099]);

    let suffix = app.get(&key, &conductor, Some("bytes=-50")).await;
    assert_eq!(suffix.body.as_ref(), &content[MIB - 50..]);

    let beyond = app.get(&key, &conductor, Some("bytes=999999999-")).await;
    assert_eq!(beyond.status, StatusCode::RANGE_NOT_SATISFIABLE);
    assert_eq!(beyond.header("content-range").as_deref(), Some("bytes */1048576"));

    // a chorister reads it too (active standalone song)
    let chorister = app.base.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    let c = app.get(&key, &chorister, Some("bytes=0-99")).await;
    assert_eq!(c.status, StatusCode::PARTIAL_CONTENT);
    assert_eq!(c.body.as_ref(), &content[0..100]);
}

#[tokio::test]
async fn oversized_upload_writes_nothing_to_gridfs() {
    let env = start_mongo().await;
    let app = MongoFilesApp::new(&env.db);
    app.insert_song("s1").await;
    let conductor = app.base.login_conductor("web").await;
    let r = app.upload("s1", &conductor, "idem-big", &pdf_parts("big.pdf", vec![b'%'; 11 * MIB])).await;
    assert_eq!(r.status, StatusCode::PAYLOAD_TOO_LARGE);
    assert_eq!(count(&env.db, "fs.files").await, 0);
    assert_eq!(count(&env.db, "fs.chunks").await, 0);
}

#[tokio::test]
async fn repeated_idempotency_key_stores_one_file_in_gridfs() {
    let env = start_mongo().await;
    let app = MongoFilesApp::new(&env.db);
    app.insert_song("s1").await;
    let conductor = app.base.login_conductor("web").await;
    let parts = pdf_parts("a.pdf", pseudo_random(300_000));
    let first = app.upload("s1", &conductor, "idem-same", &parts).await;
    let second = app.upload("s1", &conductor, "idem-same", &parts).await;
    assert_eq!(first.status, StatusCode::CREATED);
    assert_eq!(second.status, StatusCode::CREATED);
    assert_eq!(first.body, second.body);
    assert_eq!(second.header("idempotent-replay").as_deref(), Some("true"));
    assert_eq!(count(&env.db, "fs.files").await, 1);
    let song = env.db.collection::<Document>("songs").find_one(doc! { "id": "s1" }).await.unwrap().unwrap();
    assert_eq!(song.get_array("files").unwrap().len(), 1);
}

#[tokio::test]
async fn upload_to_a_missing_song_leaves_no_orphan_in_gridfs() {
    let env = start_mongo().await;
    let app = MongoFilesApp::new(&env.db);
    let conductor = app.base.login_conductor("web").await;
    let r = app.upload("ghost", &conductor, "idem-ghost", &pdf_parts("a.pdf", pseudo_random(1000))).await;
    assert_eq!(r.status, StatusCode::NOT_FOUND);
    assert_eq!(count(&env.db, "fs.files").await, 0);
    assert_eq!(count(&env.db, "fs.chunks").await, 0);
}

#[tokio::test]
async fn chorister_access_follows_the_presentation_of_the_song() {
    let env = start_mongo().await;
    let app = MongoFilesApp::new(&env.db);
    app.insert_song("s1").await;
    let conductor = app.base.login_conductor("web").await;
    let r = app.upload("s1", &conductor, "idem-p", &pdf_parts("a.pdf", pseudo_random(2000))).await;
    let key = r.json()["song"]["files"][0]["storageKey"].as_str().unwrap().to_string();
    let chorister = app.base.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;

    let presentations = env.db.collection::<Document>("presentations");
    presentations
        .insert_one(doc! { "id": "p1", "choirId": "c1", "status": "preparacao", "published": true,
            "songs": [ { "songId": "s1" } ] })
        .await
        .unwrap();
    assert_eq!(app.get(&key, &chorister, None).await.status, StatusCode::UNAUTHORIZED, "presentation in preparation");

    presentations.update_one(doc! { "id": "p1" }, doc! { "$set": { "status": "ensaio" } }).await.unwrap();
    assert_eq!(app.get(&key, &chorister, None).await.status, StatusCode::OK, "presentation active");

    env.db
        .collection::<Document>("songs")
        .update_one(doc! { "id": "s1" }, doc! { "$set": { "deleteAt": "2026-12-01T00:00:00.000Z" } })
        .await
        .unwrap();
    assert_eq!(app.get(&key, &chorister, None).await.status, StatusCode::UNAUTHORIZED, "song in the trash");
    assert_eq!(app.get(&key, &conductor, None).await.status, StatusCode::OK, "conductor still reads it");
}
