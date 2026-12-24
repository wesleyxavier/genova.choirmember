//! Catalog repositories and routes against a real MongoDB (Testcontainers).
//! Needs Docker. Never touches a MongoDB outside the container it starts.

mod catalog_support;
mod common;

use std::sync::Arc;

use api::application::catalog::ports::{
    ChoirRepository, NoticeRepository, PresentationRepository, SongRepository, StoredFiles,
};
use api::application::catalog::storage_service::StorageLimits;
use api::application::clock::FakeClock;
use api::di::data::DataPorts;
use api::domain::catalog::choir::Choir;
use api::domain::catalog::notice::Notice;
use api::domain::catalog::presentation::Presentation;
use api::domain::catalog::song::Song;
use api::infrastructure::mongo::{
    self, MongoChoirRepository, MongoMemberRepository, MongoNoticeRepository,
    MongoPresentationRepository, MongoSongRepository, MongoStoredFiles,
};
use axum::http::{Method, StatusCode};
use catalog_support::{CatalogApp, Fakes};
use common::{config_with, start_time};
use mongodb::bson::oid::ObjectId;
use mongodb::bson::{doc, Binary, Bson, Document};
use mongodb::Database;
use serde_json::{json, Value};
use testcontainers::runners::AsyncRunner;
use testcontainers::{ContainerAsync, ImageExt};
use testcontainers_modules::mongo::Mongo;

struct Env {
    _container: ContainerAsync<Mongo>,
    db: Database,
}

async fn start_mongo() -> Env {
    let container = Mongo::default().with_tag("7").start().await.expect("start mongo (is Docker running?)");
    let port = container.get_host_port_ipv4(27017).await.unwrap();
    let uri = format!("mongodb://127.0.0.1:{port}/choirmember_catalog_test");
    let db = mongo::connect(&uri).await.expect("connect");
    mongo::ensure_indexes(&db).await.expect("indexes");
    Env { _container: container, db }
}

/// Whole app (HTTP) on the Mongo repositories, with a fake clock.
fn app_on(db: &Database) -> CatalogApp {
    let clock = FakeClock::new(start_time());
    let data = DataPorts {
        choirs: Arc::new(MongoChoirRepository::new(db)),
        notices: Arc::new(MongoNoticeRepository::new(db)),
        presentations: Arc::new(MongoPresentationRepository::new(db)),
        songs: Arc::new(MongoSongRepository::new(db)),
        members: Arc::new(MongoMemberRepository::new(db)),
        files: Arc::new(MongoStoredFiles::new(db)),
        clock: Arc::new(clock.clone()),
        limits: StorageLimits::default(),
    };
    CatalogApp::build(config_with(&[]), clock, Fakes::new(), data)
}

async fn all(db: &Database, collection: &str) -> Vec<Document> {
    let mut cursor = db.collection::<Document>(collection).find(doc! {}).await.unwrap();
    let mut out = Vec::new();
    while cursor.advance().await.unwrap() {
        out.push(cursor.deserialize_current().unwrap());
    }
    out
}

fn song(id: &str, title: &str) -> Song {
    serde_json::from_value(json!({
        "id": id, "choirId": "default", "title": title, "titleNorm": title.to_lowercase(),
        "createdAt": "2027-01-01T00:00:00.000Z", "updatedAt": "2027-01-01T00:00:00.000Z", "files": []
    }))
    .unwrap()
}

// ---------------------------------------------------------------- legacy documents

#[tokio::test]
async fn reads_documents_written_by_the_nextjs_app() {
    let env = start_mongo().await;
    // Shapes copied from the legacy repositories: ObjectId `_id`, ISO strings, optional fields missing.
    env.db
        .collection::<Document>("songs")
        .insert_one(doc! {
            "_id": ObjectId::new(), "id": "legacy-song", "choirId": "default", "presentationId": "",
            "title": "Ave Maria", "titleNorm": "ave maria", "note": Bson::Null, "published": true,
            "status": "ativa", "activeFrom": Bson::Null, "activeUntil": Bson::Null, "deleteAt": Bson::Null,
            "createdAt": "2026-05-01T10:00:00.000Z", "updatedAt": "2026-05-01T10:00:00.000Z",
            "files": [{
                "id": "f1", "songId": "legacy-song", "type": "audio", "label": "Soprano", "voiceId": "soprano",
                "fileName": "a.opus", "storageKey": "0123456789abcdef01234567", "mimeType": "audio/ogg",
                "sizeBytes": 1234, "durationSec": 61, "active": true, "uploadedAt": "2026-05-01T10:00:00.000Z",
                "version": 2, "source": { "provider": "upload" }
            }],
        })
        .await
        .unwrap();
    env.db
        .collection::<Document>("songs")
        .insert_one(doc! { "_id": ObjectId::new(), "id": "bare", "choirId": "default", "title": "Bare" })
        .await
        .unwrap();
    env.db
        .collection::<Document>("presentations")
        .insert_one(doc! {
            "_id": ObjectId::new(), "id": "p-old", "choirId": "default", "name": "Old", "status": "past",
            "order": 3, "driveUrl": Bson::Null, "date": "2026-03-01",
        })
        .await
        .unwrap();
    env.db
        .collection::<Document>("choirs")
        .insert_one(doc! { "_id": ObjectId::new(), "id": "default", "choirId": "default", "slug": "default",
            "name": "Coral IPB", "church": "IPB", "conductorNote": Bson::Null })
        .await
        .unwrap();
    env.db
        .collection::<Document>("notices")
        .insert_one(doc! { "_id": ObjectId::new(), "id": "n1", "choirId": "default", "text": "Hi", "active": true,
            "createdAt": "2026-05-01T10:00:00.000Z", "updatedAt": "2026-05-01T10:00:00.000Z" })
        .await
        .unwrap();

    let app = app_on(&env.db);
    let cookie = app.conductor().await;

    let songs = app.get("/api/songs", Some(&cookie)).await.json();
    let list = songs["songs"].as_array().unwrap();
    assert_eq!(list.len(), 2);
    let legacy = list.iter().find(|s| s["id"] == "legacy-song").unwrap();
    assert_eq!(legacy["files"][0]["durationSec"], 61);
    assert_eq!(legacy["files"][0]["version"], 2);
    assert_eq!(legacy["files"][0]["source"], json!({"provider": "upload"}));
    assert!(legacy.get("_id").is_none());
    let bare = list.iter().find(|s| s["id"] == "bare").unwrap();
    assert_eq!((bare["published"].clone(), bare["presentationId"].clone(), bare["files"].clone()), (json!(true), json!(""), json!([])));

    let presentations = app.get("/api/presentations", Some(&cookie)).await.json();
    let old = &presentations["presentations"][0];
    assert_eq!(old["dates"], json!(["2026-03-01"]), "legacy `date` becomes `dates`");
    assert_eq!(old["date"], "2026-03-01");
    assert!(old.get("_id").is_none());

    let choir = app.get("/api/choir", Some(&cookie)).await.json();
    assert_eq!(choir["choir"]["name"], "Coral IPB");
    assert_eq!(choir["choir"]["voices"].as_array().unwrap().len(), 4, "missing voices fall back to the defaults");

    let notices = app.get("/api/notices", Some(&cookie)).await.json();
    assert_eq!(notices["notices"][0]["text"], "Hi");
}

// ---------------------------------------------------------------- stored format

#[tokio::test]
async fn writes_the_same_document_shape_as_the_nextjs_app() {
    let env = start_mongo().await;
    let app = app_on(&env.db);
    let cookie = app.conductor().await;

    app.post("/api/songs", Some(&cookie), json!({"title": "Ação"})).await;
    let stored = &all(&env.db, "songs").await[0];
    assert_eq!(stored.get_str("title").unwrap(), "Ação");
    assert_eq!(stored.get_str("titleNorm").unwrap(), "acao");
    assert_eq!(stored.get_str("createdAt").unwrap(), "2027-01-15T08:00:00.000Z", "ISO string, not a BSON date");
    assert_eq!(stored.get_str("updatedAt").unwrap(), "2027-01-15T08:00:00.000Z");
    assert_eq!(stored.get("deleteAt"), Some(&Bson::Null));
    assert_eq!(stored.get_array("files").unwrap().len(), 0);
    assert_eq!(stored.get_str("choirId").unwrap(), "default");
    assert!(matches!(stored.get("_id"), Some(Bson::ObjectId(_))), "automatic ObjectId, like the legacy app");

    app.get("/api/choir", Some(&cookie)).await;
    let choir = &all(&env.db, "choirs").await[0];
    assert_eq!(choir.get_str("id").unwrap(), "default");
    assert_eq!(choir.get_str("choirId").unwrap(), "default");
    assert_eq!(choir.get_array("voices").unwrap().len(), 4);

    app.post("/api/presentations", Some(&cookie), json!({"name": "P", "dates": ["2027-05-01"]})).await;
    let p = &all(&env.db, "presentations").await[0];
    assert_eq!(p.get_str("date").unwrap(), "2027-05-01");
    assert_eq!(p.get_array("dates").unwrap().len(), 1);
    assert_eq!(p.get("driveUrl"), Some(&Bson::Null));

    app.post("/api/notices", Some(&cookie), json!({"text": "Hello"})).await;
    let n = &all(&env.db, "notices").await[0];
    assert_eq!(n.get_str("text").unwrap(), "Hello");
    assert_eq!(n.get_str("createdAt").unwrap(), "2027-01-15T08:00:00.000Z");
}

#[tokio::test]
async fn catalog_indexes_exist() {
    let env = start_mongo().await;
    let songs = env.db.collection::<Document>("songs").list_index_names().await.unwrap();
    for name in ["choirId_1", "id_1", "choirId_1_titleNorm_1", "choirId_1_status_1", "deleteAt_1"] {
        assert!(songs.contains(&name.to_string()), "songs misses {name}: {songs:?}");
    }
    for collection in ["choirs", "presentations", "notices"] {
        let names = env.db.collection::<Document>(collection).list_index_names().await.unwrap();
        assert!(names.contains(&"choirId_1".to_string()) && names.contains(&"id_1".to_string()), "{collection}: {names:?}");
    }
    // running it again is safe
    mongo::ensure_indexes(&env.db).await.unwrap();
}

// ---------------------------------------------------------------- repositories

#[tokio::test]
async fn choir_repository_upserts_by_id_and_finds_by_choir_id() {
    let env = start_mongo().await;
    let repo = MongoChoirRepository::new(&env.db);
    assert!(repo.find_by_id("default").await.unwrap().is_none());
    let mut choir = Choir::new_default("default");
    repo.save(&choir).await.unwrap();
    choir.name = "Renamed".into();
    repo.save(&choir).await.unwrap();
    assert_eq!(all(&env.db, "choirs").await.len(), 1, "upsert keeps one document");
    assert_eq!(repo.find_by_id("default").await.unwrap().unwrap().name, "Renamed");

    env.db
        .collection::<Document>("choirs")
        .insert_one(doc! { "id": "other-id", "choirId": "by-choir-id", "name": "X" })
        .await
        .unwrap();
    assert!(repo.find_by_id("by-choir-id").await.unwrap().is_some(), "lookup uses id or choirId");
}

#[tokio::test]
async fn notice_repository_orders_filters_and_deletes() {
    let env = start_mongo().await;
    let repo = MongoNoticeRepository::new(&env.db);
    let notice = |id: &str, choir: &str, created: &str| Notice {
        id: id.into(),
        choir_id: choir.into(),
        text: id.into(),
        active: true,
        created_at: created.into(),
        updated_at: created.into(),
    };
    repo.save(&notice("old", "default", "2027-01-01T00:00:00.000Z")).await.unwrap();
    repo.save(&notice("new", "default", "2027-01-02T00:00:00.000Z")).await.unwrap();
    repo.save(&notice("other", "other", "2027-01-03T00:00:00.000Z")).await.unwrap();

    let ids: Vec<_> = repo.list_by_choir("default").await.unwrap().into_iter().map(|n| n.id).collect();
    assert_eq!(ids, ["new", "old"]);
    assert_eq!(repo.find_by_id("old").await.unwrap().unwrap().choir_id, "default");
    assert!(repo.find_by_id("nope").await.unwrap().is_none());
    assert!(repo.delete("old").await.unwrap());
    assert!(!repo.delete("old").await.unwrap());
}

#[tokio::test]
async fn presentation_repository_orders_by_order_and_upserts() {
    let env = start_mongo().await;
    let repo = MongoPresentationRepository::new(&env.db);
    let presentation = |id: &str, order: i64| -> Presentation {
        serde_json::from_value(json!({"id": id, "choirId": "default", "name": id, "status": "current", "order": order, "driveUrl": null}))
            .unwrap()
    };
    repo.save(&presentation("b", 2)).await.unwrap();
    repo.save(&presentation("a", 1)).await.unwrap();
    repo.save(&presentation("a", 5)).await.unwrap();
    assert_eq!(all(&env.db, "presentations").await.len(), 2);
    let ids: Vec<_> = repo.list_by_choir("default").await.unwrap().into_iter().map(|p| p.id).collect();
    assert_eq!(ids, ["b", "a"]);
    assert!(repo.delete("b").await.unwrap());
    assert!(!repo.delete("b").await.unwrap());
}

#[tokio::test]
async fn song_repository_rules() {
    let env = start_mongo().await;
    let repo = MongoSongRepository::new(&env.db);

    let mut with_file = song("s1", "One");
    with_file.files = serde_json::from_value(json!([{
        "id": "f", "type": "audio", "sizeBytes": 3, "active": true, "voiceId": "tenor", "storageKey": "0123456789abcdef01234567"
    }]))
    .unwrap();
    repo.save(&with_file).await.unwrap();
    repo.save(&song("s2", "Two")).await.unwrap();

    // metadata save never touches `files`
    let mut renamed = song("s1", "One renamed");
    renamed.files = vec![];
    repo.save_metadata(&renamed).await.unwrap();
    let stored = repo.find_by_id("s1").await.unwrap().unwrap();
    assert_eq!(stored.title, "One renamed");
    assert_eq!(stored.files.len(), 1);

    // duplicate title rules
    assert!(repo.title_taken("default", "two", "other-id").await.unwrap());
    assert!(!repo.title_taken("default", "two", "s2").await.unwrap(), "the song itself does not count");
    assert!(!repo.title_taken("another-choir", "two", "x").await.unwrap());
    repo.mark_deleted("s2", "2027-02-01T00:00:00.000Z", "2027-01-15T00:00:00.000Z").await.unwrap();
    assert!(!repo.title_taken("default", "two", "x").await.unwrap(), "a trashed song frees its title");

    // trash state
    let trashed = repo.find_by_id("s2").await.unwrap().unwrap();
    assert_eq!(trashed.delete_at.as_deref(), Some("2027-02-01T00:00:00.000Z"));
    assert!(!repo.mark_deleted("ghost", "x", "y").await.unwrap());
    assert!(repo.clear_deleted("s2", "2027-01-16T00:00:00.000Z").await.unwrap());
    let raw = &all(&env.db, "songs").await;
    let s2 = raw.iter().find(|d| d.get_str("id") == Ok("s2")).unwrap();
    assert!(!s2.contains_key("deleteAt"), "restore removes the field, like the legacy $unset");
    assert!(!repo.clear_deleted("ghost", "y").await.unwrap());

    // expired trash: string compare of ISO dates, optional choir filter
    repo.mark_deleted("s2", "2027-01-10T00:00:00.000Z", "x").await.unwrap();
    repo.mark_deleted("s1", "2027-03-01T00:00:00.000Z", "x").await.unwrap();
    let expired = repo.list_expired_trash(None, "2027-02-01T00:00:00.000Z").await.unwrap();
    assert_eq!(expired.iter().map(|s| s.id.as_str()).collect::<Vec<_>>(), ["s2"]);
    assert!(repo.list_expired_trash(Some("another-choir"), "2030-01-01T00:00:00.000Z").await.unwrap().is_empty());

    // lookups
    assert_eq!(repo.find_by_ids(&["s1".into(), "s2".into(), "nope".into()]).await.unwrap().len(), 2);
    assert!(repo.find_by_ids(&[]).await.unwrap().is_empty());

    // voices in use (files.voiceId) and the legacy assets.voiceId
    assert!(repo.voices_in_use("default", &["tenor".into()]).await.unwrap());
    assert!(!repo.voices_in_use("default", &["soprano".into()]).await.unwrap());
    assert!(!repo.voices_in_use("another-choir", &["tenor".into()]).await.unwrap());
    env.db
        .collection::<Document>("songs")
        .insert_one(doc! { "id": "old", "choirId": "default", "title": "Old", "assets": [{ "voiceId": "baixo" }] })
        .await
        .unwrap();
    assert!(repo.voices_in_use("default", &["baixo".into()]).await.unwrap());

    repo.delete_permanently("s1").await.unwrap();
    assert!(repo.find_by_id("s1").await.unwrap().is_none());
}

#[tokio::test]
async fn stored_files_sum_and_delete_gridfs_documents() {
    let env = start_mongo().await;
    let files = MongoStoredFiles::new(&env.db);
    assert_eq!(files.total_bytes().await.unwrap(), 0, "empty bucket");

    let (a, b) = (ObjectId::new(), ObjectId::new());
    let fs_files = env.db.collection::<Document>("fs.files");
    let fs_chunks = env.db.collection::<Document>("fs.chunks");
    fs_files.insert_one(doc! { "_id": a, "length": 1000_i64, "filename": "a.pdf" }).await.unwrap();
    fs_files.insert_one(doc! { "_id": b, "length": 24_i32, "filename": "b.opus" }).await.unwrap();
    for (files_id, n) in [(a, 0), (a, 1), (b, 0)] {
        let data = Binary { subtype: mongodb::bson::spec::BinarySubtype::Generic, bytes: vec![1, 2, 3] };
        fs_chunks.insert_one(doc! { "files_id": files_id, "n": n, "data": data }).await.unwrap();
    }
    assert_eq!(files.total_bytes().await.unwrap(), 1024);

    files.delete(&a.to_hex()).await.unwrap();
    assert_eq!(files.total_bytes().await.unwrap(), 24);
    assert_eq!(fs_chunks.count_documents(doc! { "files_id": a }).await.unwrap(), 0, "chunks are removed too");
    assert_eq!(fs_chunks.count_documents(doc! { "files_id": b }).await.unwrap(), 1, "other files stay");

    // invalid keys (old Drive ids, uppercase hex, empty) are ignored
    for key in ["drive-file-id", "", &b.to_hex().to_uppercase()] {
        files.delete(key).await.unwrap();
    }
    assert_eq!(files.total_bytes().await.unwrap(), 24);
}

// ---------------------------------------------------------------- routes on MongoDB

#[tokio::test]
async fn song_lifecycle_over_http_on_mongo() {
    let env = start_mongo().await;
    let app = app_on(&env.db);
    let cookie = app.conductor().await;

    let created = app.post("/api/songs", Some(&cookie), json!({"title": "Lifecycle"})).await;
    assert_eq!(created.status, StatusCode::CREATED);
    let id = created.json()["song"]["id"].as_str().unwrap().to_string();

    let dup = app.post("/api/songs", Some(&cookie), json!({"title": "lifecycle"})).await;
    assert_eq!(dup.status, StatusCode::CONFLICT);

    let updated = app.post("/api/songs", Some(&cookie), json!({"id": id, "title": "Lifecycle 2", "note": "n"})).await;
    assert_eq!(updated.status, StatusCode::OK);
    assert_eq!(updated.json()["song"]["note"], "n");
    assert_eq!(all(&env.db, "songs").await.len(), 1);

    let trashed = app.delete(&format!("/api/songs/{id}"), Some(&cookie)).await;
    assert_eq!(trashed.json()["song"]["deleteAt"], "2027-02-14T08:00:00.000Z");
    assert_eq!(app.get("/api/songs", Some(&cookie)).await.json()["songs"].as_array().unwrap().len(), 0);
    assert_eq!(app.get("/api/songs?trashOnly=true", Some(&cookie)).await.json()["songs"].as_array().unwrap().len(), 1);

    let restored = app.patch(&format!("/api/songs/{id}"), Some(&cookie), json!({"action": "restore"})).await;
    assert_eq!(restored.json()["song"]["deleteAt"], Value::Null);
    assert_eq!(app.get("/api/songs", Some(&cookie)).await.json()["songs"].as_array().unwrap().len(), 1);
}

#[tokio::test]
async fn purge_removes_song_and_gridfs_files_on_mongo() {
    let env = start_mongo().await;
    let app = app_on(&env.db);
    let cookie = app.conductor().await;
    let key = ObjectId::new();
    env.db.collection::<Document>("fs.files").insert_one(doc! { "_id": key, "length": 500_i64 }).await.unwrap();
    env.db
        .collection::<Document>("fs.chunks")
        .insert_one(doc! { "files_id": key, "n": 0, "data": Binary { subtype: mongodb::bson::spec::BinarySubtype::Generic, bytes: vec![9] } })
        .await
        .unwrap();
    env.db
        .collection::<Document>("songs")
        .insert_one(doc! {
            "id": "to-purge", "choirId": "default", "title": "Bye", "deleteAt": "2027-03-01T00:00:00.000Z",
            "files": [{ "id": "f", "type": "pdf", "sizeBytes": 500, "active": true, "storageKey": key.to_hex() }],
        })
        .await
        .unwrap();

    let usage = app.get("/api/storage/usage", Some(&cookie)).await;
    assert_eq!(usage.json()["totalBytes"], 500);

    let r = app.post("/api/trash/purge", Some(&cookie), json!({"ids": ["to-purge"]})).await;
    assert_eq!(r.json(), json!({"purgedCount": 1, "purgedIds": ["to-purge"]}));
    assert!(all(&env.db, "songs").await.is_empty());
    assert!(all(&env.db, "fs.files").await.is_empty());
    assert!(all(&env.db, "fs.chunks").await.is_empty());
    assert_eq!(app.get("/api/storage/usage", Some(&cookie)).await.json()["totalBytes"], 0);
}

#[tokio::test]
async fn idempotent_posts_create_one_document_on_mongo() {
    let env = start_mongo().await;
    let app = app_on(&env.db);
    let cookie = app.conductor().await;
    let key: &[(&str, &str)] = &[("idempotency-key", "mongo-key-1")];
    for (path, body) in [
        ("/api/songs", json!({"title": "S"})),
        ("/api/presentations", json!({"name": "P"})),
        ("/api/notices", json!({"text": "N"})),
    ] {
        let first = app.request(Method::POST, path, Some(&cookie), Some(body.clone()), key).await;
        let again = app.request(Method::POST, path, Some(&cookie), Some(body), key).await;
        assert_eq!((first.status, again.status), (StatusCode::CREATED, StatusCode::CREATED), "{path}");
        assert_eq!(first.body, again.body, "{path}");
    }
    assert_eq!(all(&env.db, "songs").await.len(), 1);
    assert_eq!(all(&env.db, "presentations").await.len(), 1);
    assert_eq!(all(&env.db, "notices").await.len(), 1);
}

#[tokio::test]
async fn nosql_operators_over_http_touch_nothing_on_mongo() {
    let env = start_mongo().await;
    let app = app_on(&env.db);
    let cookie = app.conductor().await;
    for (path, body) in [
        ("/api/songs", json!({"title": {"$gt": ""}})),
        ("/api/songs", json!({"title": "A", "id": {"$ne": "x"}})),
        ("/api/presentations", json!({"name": {"$ne": ""}})),
        ("/api/notices", json!({"text": {"$ne": ""}})),
        ("/api/choir", json!({"name": "x", "a.b": 1})),
        ("/api/trash/purge", json!({"ids": [{"$ne": ""}], "purgeExpired": true})),
    ] {
        let r = app.post(path, Some(&cookie), body.clone()).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{path} {body}");
    }
    for collection in ["songs", "presentations", "notices", "choirs"] {
        assert!(all(&env.db, collection).await.is_empty(), "{collection}");
    }
}

#[tokio::test]
async fn query_strings_cannot_inject_operators_on_mongo() {
    let env = start_mongo().await;
    let app = app_on(&env.db);
    let cookie = app.conductor().await;
    app.post("/api/songs", Some(&cookie), json!({"title": "A"})).await;
    // a `choirId` like `x[$ne]=1` is just a string: it matches no choir
    let r = app.get("/api/songs?choirId[$ne]=1", Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["songs"].as_array().unwrap().len(), 1, "unknown query keys are ignored");
    let r = app.get("/api/songs?choirId=%7B%22%24ne%22%3A1%7D", Some(&cookie)).await;
    assert_eq!(r.json()["songs"].as_array().unwrap().len(), 0);
}

#[tokio::test]
async fn database_outage_gives_a_generic_500_on_catalog_routes() {
    let env = start_mongo().await;
    let app = app_on(&env.db);
    let cookie = app.conductor().await;
    env._container.stop().await.unwrap();
    // Each call waits for the driver's server selection timeout, so only two routes are checked.
    for path in ["/api/songs", "/api/storage/usage"] {
        let r = app.get(path, Some(&cookie)).await;
        assert_eq!(r.status, StatusCode::INTERNAL_SERVER_ERROR, "{path}");
        let text = r.text();
        assert_eq!(r.json()["error"], "Internal server error", "{path}");
        assert!(!text.contains("27017") && !text.to_lowercase().contains("mongo"), "{path}: {text}");
    }
}
