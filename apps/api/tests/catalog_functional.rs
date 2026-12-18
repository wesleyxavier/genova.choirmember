//! Functional tests of the catalog routes, by HTTP, with in-memory fakes.
//!
//! Access rules (same as the legacy Next.js app):
//! - no session: 401 on every route;
//! - chorister (or conductor in chorister mode): reads with `GET`, 403 on writes;
//! - conductor in conductor mode: everything.

mod catalog_support;
mod common;

use api::application::catalog::storage_service::StorageLimits;
use axum::http::{Method, StatusCode};
use catalog_support::CatalogApp;
use serde_json::{json, Value};

const KEY: &[(&str, &str)] = &[("idempotency-key", "key-1")];

fn song_doc(id: &str, title: &str, status: &str) -> api::domain::catalog::song::Song {
    serde_json::from_value(json!({
        "id": id, "choirId": "default", "title": title, "status": status, "published": true,
        "createdAt": "2027-01-01T00:00:00.000Z", "updatedAt": "2027-01-01T00:00:00.000Z",
        "files": [
            {"id": format!("{id}-pdf"), "songId": id, "type": "pdf", "label": "PDF", "fileName": "a.pdf",
             "storageKey": "aaaaaaaaaaaaaaaaaaaaaaaa", "mimeType": "application/pdf", "sizeBytes": 10,
             "active": true, "uploadedAt": "2027-01-01T00:00:00.000Z"},
            {"id": format!("{id}-old"), "songId": id, "type": "pdf", "label": "PDF", "fileName": "b.pdf",
             "storageKey": "bbbbbbbbbbbbbbbbbbbbbbbb", "mimeType": "application/pdf", "sizeBytes": 20,
             "active": false, "uploadedAt": "2026-01-01T00:00:00.000Z"}
        ]
    }))
    .unwrap()
}

// ---------------------------------------------------------------- disabled routes

#[tokio::test]
async fn the_ten_disabled_routes_do_not_exist() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let paths = [
        "/api/drive/callback",
        "/api/drive/connect",
        "/api/drive/connection",
        "/api/import/google-drive",
        "/api/storage/download",
        "/api/storage/dropbox/upload",
        "/api/storage/folder",
        "/api/storage/google-drive/upload",
        "/api/storage/list",
        "/api/storage/providers",
    ];
    for path in paths {
        for method in [Method::GET, Method::POST, Method::PUT, Method::PATCH, Method::DELETE] {
            let r = app.request(method.clone(), path, Some(&cookie), Some(json!({})), &[]).await;
            assert_eq!(r.status, StatusCode::NOT_FOUND, "{method} {path}");
            assert_eq!(r.json()["error"], "Not found", "{method} {path}");
        }
    }
}

// ---------------------------------------------------------------- choir

#[tokio::test]
async fn choir_get_needs_a_session_and_creates_the_default() {
    let app = CatalogApp::new();
    assert_eq!(app.get("/api/choir", None).await.status, StatusCode::UNAUTHORIZED);

    let chorister = app.chorister().await;
    let r = app.get("/api/choir", Some(&chorister)).await;
    assert_eq!(r.status, StatusCode::OK);
    let choir = &r.json()["choir"];
    assert_eq!(choir["id"], "default");
    assert_eq!(choir["slug"], "default");
    assert_eq!(choir["name"], "Coral");
    assert_eq!(choir["church"], "");
    assert_eq!(choir["conductorNote"], Value::Null);
    assert_eq!(choir["voices"].as_array().unwrap().len(), 4);
    assert!(choir.get("choirId").is_none() && choir.get("_id").is_none());

    let other = app.get("/api/choir?choirId=ipb", Some(&chorister)).await;
    assert_eq!(other.json()["choir"]["id"], "ipb");
}

#[tokio::test]
async fn choir_write_is_conductor_only() {
    let app = CatalogApp::new();
    let body = json!({"name": "IPB"});
    assert_eq!(app.post("/api/choir", None, body.clone()).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(app.patch("/api/choir", None, body.clone()).await.status, StatusCode::UNAUTHORIZED);
    let chorister = app.chorister().await;
    assert_eq!(app.post("/api/choir", Some(&chorister), body.clone()).await.status, StatusCode::FORBIDDEN);
    assert_eq!(app.patch("/api/choir", Some(&chorister), body.clone()).await.status, StatusCode::FORBIDDEN);
    let in_mode = app.conductor_in_chorister_mode().await;
    assert_eq!(app.post("/api/choir", Some(&in_mode), body).await.status, StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn choir_post_and_patch_update_the_profile_partially() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let r = app
        .post("/api/choir", Some(&cookie), json!({"name": "Coral IPB", "church": "Jardim Alvorada", "regenteName": "Ana"}))
        .await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["choir"]["name"], "Coral IPB");
    assert_eq!(r.json()["choir"]["regenteName"], "Ana");

    let r = app.patch("/api/choir", Some(&cookie), json!({"conductorNote": "Be on time"})).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["choir"]["conductorNote"], "Be on time");
    assert_eq!(r.json()["choir"]["name"], "Coral IPB", "PATCH keeps the other fields");

    let r = app.patch("/api/choir", Some(&cookie), json!({"conductorNote": null})).await;
    assert_eq!(r.json()["choir"]["conductorNote"], Value::Null);

    let read = app.get("/api/choir", Some(&cookie)).await;
    assert_eq!(read.json()["choir"]["church"], "Jardim Alvorada");
}

#[tokio::test]
async fn choir_voice_with_files_cannot_be_removed() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let mut song = song_doc("s1", "Song", "ativa");
    song.files[0].voice_id = Some("tenor".into());
    app.fakes.songs.insert(song);

    let current = app.get("/api/choir", Some(&cookie)).await.json()["choir"]["voices"].clone();
    let without_tenor: Vec<Value> =
        current.as_array().unwrap().iter().filter(|v| v["id"] != "tenor").cloned().collect();
    let r = app.post("/api/choir", Some(&cookie), json!({"voices": without_tenor})).await;
    assert_eq!(r.status, StatusCode::CONFLICT);
    assert_eq!(
        r.json()["error"],
        "Cannot delete a voice that has linked files in songs. Deactivate it instead (active: false)."
    );

    let mut deactivated = current.as_array().unwrap().clone();
    for voice in deactivated.iter_mut().filter(|v| v["id"] == "tenor") {
        voice["active"] = json!(false);
    }
    let r = app.post("/api/choir", Some(&cookie), json!({"voices": deactivated})).await;
    assert_eq!(r.status, StatusCode::OK);
}

#[tokio::test]
async fn choir_rejects_bad_bodies() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let r = app.raw(Method::POST, "/api/choir", Some(&cookie), "not json").await;
    assert_eq!((r.status, r.json()["error"].as_str()), (StatusCode::BAD_REQUEST, Some("Invalid JSON payload")));
    for body in [
        json!({"name": {"$gt": ""}}),
        json!({"a.b": 1}),
        json!({"voices": [{"id": "x", "name": "x", "abbr": "x", "aliases": [], "order": 1, "active": true, "$set": 1}]}),
        json!({"name": 5}),
    ] {
        let r = app.post("/api/choir", Some(&cookie), body.clone()).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{body}");
    }
    // PUT is not part of the API.
    assert_eq!(app.request(Method::PUT, "/api/choir", Some(&cookie), Some(json!({})), &[]).await.status, StatusCode::METHOD_NOT_ALLOWED);
}

// ---------------------------------------------------------------- notices

#[tokio::test]
async fn notices_get_filters_by_role() {
    let app = CatalogApp::new();
    assert_eq!(app.get("/api/notices", None).await.status, StatusCode::UNAUTHORIZED);
    let cookie = app.conductor().await;
    app.post("/api/notices", Some(&cookie), json!({"text": "visible"})).await;
    app.post("/api/notices", Some(&cookie), json!({"text": "hidden", "active": false})).await;

    let conductor = app.get("/api/notices", Some(&cookie)).await;
    assert_eq!(conductor.status, StatusCode::OK);
    assert_eq!(conductor.json()["notices"].as_array().unwrap().len(), 2);

    let chorister = app.chorister().await;
    let r = app.get("/api/notices", Some(&chorister)).await;
    assert_eq!(r.json()["notices"].as_array().unwrap().len(), 1);
    assert_eq!(r.json()["notices"][0]["text"], "visible");

    let in_mode = app.conductor_in_chorister_mode().await;
    assert_eq!(app.get("/api/notices", Some(&in_mode)).await.json()["notices"].as_array().unwrap().len(), 1);
}

#[tokio::test]
async fn notices_post_creates_then_updates() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let created = app.post("/api/notices", Some(&cookie), json!({"text": "  Rehearsal  "})).await;
    assert_eq!(created.status, StatusCode::CREATED);
    let notice = created.json()["notice"].clone();
    assert_eq!(notice["text"], "Rehearsal");
    assert_eq!(notice["active"], true);
    assert_eq!(notice["choirId"], "default");
    assert!(notice["createdAt"].as_str().unwrap().ends_with('Z'));
    let id = notice["id"].as_str().unwrap().to_string();

    let updated = app.post("/api/notices", Some(&cookie), json!({"id": id, "active": false})).await;
    assert_eq!(updated.status, StatusCode::OK);
    assert_eq!(updated.json()["notice"]["active"], false);
    assert_eq!(updated.json()["notice"]["text"], "Rehearsal");
}

#[tokio::test]
async fn notices_post_access_and_validation() {
    let app = CatalogApp::new();
    let body = json!({"text": "x"});
    assert_eq!(app.post("/api/notices", None, body.clone()).await.status, StatusCode::UNAUTHORIZED);
    let chorister = app.chorister().await;
    assert_eq!(app.post("/api/notices", Some(&chorister), body).await.status, StatusCode::FORBIDDEN);

    let cookie = app.conductor().await;
    let r = app.post("/api/notices", Some(&cookie), json!({"text": "  "})).await;
    assert_eq!((r.status, r.json()["error"].as_str()), (StatusCode::BAD_REQUEST, Some("Notice text is required")));
    let r = app.post("/api/notices", Some(&cookie), json!({})).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    let r = app.post("/api/notices", Some(&cookie), json!({"text": "a".repeat(201)})).await;
    assert_eq!(r.json()["error"], "Notice text must be at most 200 characters");
    let r = app.raw(Method::POST, "/api/notices", Some(&cookie), "{").await;
    assert_eq!(r.json()["error"], "Invalid JSON payload");
    for body in [json!({"text": {"$gt": ""}}), json!({"text": "x", "a.b": 1}), json!({"text": "x", "$where": "1"})] {
        assert_eq!(app.post("/api/notices", Some(&cookie), body.clone()).await.status, StatusCode::BAD_REQUEST, "{body}");
    }
    assert_eq!(app.get("/api/notices", Some(&cookie)).await.json()["notices"].as_array().unwrap().len(), 0);
}

#[tokio::test]
async fn notices_post_is_idempotent_with_a_key() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let body = json!({"text": "once"});
    let first = app.request(Method::POST, "/api/notices", Some(&cookie), Some(body.clone()), KEY).await;
    let again = app.request(Method::POST, "/api/notices", Some(&cookie), Some(body), KEY).await;
    assert_eq!(first.status, StatusCode::CREATED);
    assert_eq!(again.status, StatusCode::CREATED);
    assert_eq!(first.body, again.body);
    assert_eq!(again.header("idempotent-replay").as_deref(), Some("true"));
    assert_eq!(app.get("/api/notices", Some(&cookie)).await.json()["notices"].as_array().unwrap().len(), 1);

    let other = app.request(Method::POST, "/api/notices", Some(&cookie), Some(json!({"text": "different"})), KEY).await;
    assert_eq!(other.status, StatusCode::UNPROCESSABLE_ENTITY);
}

#[tokio::test]
async fn notices_delete() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let id = app.post("/api/notices", Some(&cookie), json!({"text": "x"})).await.json()["notice"]["id"]
        .as_str()
        .unwrap()
        .to_string();
    let path = format!("/api/notices?id={id}");
    assert_eq!(app.delete(&path, None).await.status, StatusCode::UNAUTHORIZED);
    let chorister = app.chorister().await;
    assert_eq!(app.delete(&path, Some(&chorister)).await.status, StatusCode::FORBIDDEN);
    assert_eq!(app.delete("/api/notices", Some(&cookie)).await.status, StatusCode::BAD_REQUEST);

    let r = app.delete(&path, Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json(), json!({"id": id, "deleted": true}));
    assert_eq!(app.get("/api/notices", Some(&cookie)).await.json()["notices"].as_array().unwrap().len(), 0);
    let again = app.delete(&path, Some(&cookie)).await;
    assert_eq!((again.status, again.json()["deleted"].clone()), (StatusCode::OK, json!(false)));
}

// ---------------------------------------------------------------- presentations

#[tokio::test]
async fn presentations_create_update_and_shape() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let created = app
        .post(
            "/api/presentations",
            Some(&cookie),
            json!({"name": "  Easter  ", "dates": ["2027-04-04", "2027-03-28"], "time": "19:30", "published": true}),
        )
        .await;
    assert_eq!(created.status, StatusCode::CREATED);
    let p = created.json()["presentation"].clone();
    assert_eq!(p["name"], "Easter");
    assert_eq!(p["status"], "current");
    assert_eq!(p["order"], 1);
    assert_eq!(p["dates"], json!(["2027-03-28", "2027-04-04"]));
    assert_eq!(p["date"], "2027-03-28");
    assert_eq!(p["time"], "19:30");
    assert_eq!(p["driveUrl"], Value::Null);
    assert_eq!(p["songs"], json!([]));
    assert!(p.get("_id").is_none());

    let id = p["id"].as_str().unwrap();
    let updated = app
        .post("/api/presentations", Some(&cookie), json!({"id": id, "name": "Easter 2027", "time": null}))
        .await;
    assert_eq!(updated.status, StatusCode::OK);
    assert_eq!(updated.json()["presentation"]["name"], "Easter 2027");
    assert_eq!(updated.json()["presentation"]["time"], Value::Null);
    assert_eq!(updated.json()["presentation"]["dates"], json!(["2027-03-28", "2027-04-04"]));
    let list = app.get("/api/presentations", Some(&cookie)).await.json();
    assert_eq!(list["presentations"].as_array().unwrap().len(), 1);
}

#[tokio::test]
async fn presentations_validation_messages() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let cases = [
        (json!({}), "Presentation name is required"),
        (json!({"name": "  "}), "Presentation name is required"),
        (json!({"name": 7}), "Presentation name is required"),
        (json!({"name": "A", "time": "25:00"}), "Dates must be YYYY-MM-DD and time must be HH:mm"),
        (json!({"name": "A", "date": "2027-13-01"}), "Dates must be YYYY-MM-DD and time must be HH:mm"),
        (json!({"name": "A", "activeFrom": 5}), "Dates must be YYYY-MM-DD and time must be HH:mm"),
        (json!({"name": "A", "dates": []}), "Presentation requires at least one valid YYYY-MM-DD date"),
        (json!({"name": "A", "dates": null}), "Presentation requires at least one valid YYYY-MM-DD date"),
        (json!({"name": "A", "dates": ["nope"]}), "Presentation requires at least one valid YYYY-MM-DD date"),
        (
            json!({"name": "A", "activeFrom": "2027-02-02", "activeUntil": "2027-02-01"}),
            "activeUntil cannot be earlier than activeFrom",
        ),
    ];
    for (body, message) in cases {
        let r = app.post("/api/presentations", Some(&cookie), body.clone()).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{body}");
        assert_eq!(r.json()["error"], message, "{body}");
    }
    let r = app.raw(Method::POST, "/api/presentations", Some(&cookie), "[").await;
    assert_eq!(r.json()["error"], "Invalid JSON payload");
    for body in [json!({"name": {"$ne": ""}}), json!({"name": "A", "x.y": 1}), json!({"name": "A", "songs": [{"songId": "a", "order": 1, "$set": 1}]})] {
        assert_eq!(app.post("/api/presentations", Some(&cookie), body.clone()).await.status, StatusCode::BAD_REQUEST, "{body}");
    }
    assert!(app.get("/api/presentations", Some(&cookie)).await.json()["presentations"].as_array().unwrap().is_empty());
}

#[tokio::test]
async fn presentations_access_rules() {
    let app = CatalogApp::new();
    assert_eq!(app.get("/api/presentations", None).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(app.post("/api/presentations", None, json!({"name": "A"})).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(app.delete("/api/presentations?id=x", None).await.status, StatusCode::UNAUTHORIZED);
    let chorister = app.chorister().await;
    assert_eq!(app.post("/api/presentations", Some(&chorister), json!({"name": "A"})).await.status, StatusCode::FORBIDDEN);
    assert_eq!(app.delete("/api/presentations?id=x", Some(&chorister)).await.status, StatusCode::FORBIDDEN);
    assert_eq!(app.get("/api/presentations", Some(&chorister)).await.status, StatusCode::OK);
}

#[tokio::test]
async fn presentations_chorister_view_and_n_to_n_links() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    app.fakes.songs.insert(song_doc("s1", "One", "ativa"));
    app.fakes.songs.insert(song_doc("s2", "Draft", "rascunho"));

    let link = |id: &str| json!({"songId": id, "order": 1});
    for (name, published, status) in [("Live", true, "publicada"), ("Hidden", false, "publicada"), ("Prep", true, "preparacao")] {
        let r = app
            .post(
                "/api/presentations",
                Some(&cookie),
                json!({"name": name, "published": published, "status": status, "songs": [link("s1"), link("s2")]}),
            )
            .await;
        assert_eq!(r.status, StatusCode::CREATED);
    }
    // The same song belongs to three presentations (N:N).
    assert_eq!(app.get("/api/presentations", Some(&cookie)).await.json()["presentations"].as_array().unwrap().len(), 3);

    let chorister = app.chorister().await;
    let r = app.get("/api/presentations", Some(&chorister)).await.json();
    let list = r["presentations"].as_array().unwrap();
    assert_eq!(list.len(), 1);
    assert_eq!(list[0]["name"], "Live");
    assert_eq!(list[0]["songs"].as_array().unwrap().len(), 1, "the draft song is filtered out");
    assert_eq!(list[0]["songs"][0]["songId"], "s1");

    // audience=chorister forces the chorister view even for the conductor.
    let forced = app.get("/api/presentations?audience=chorister", Some(&cookie)).await.json();
    assert_eq!(forced["presentations"].as_array().unwrap().len(), 1);
}

#[tokio::test]
async fn presentations_post_is_idempotent_with_a_key() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let body = json!({"name": "Once"});
    let first = app.request(Method::POST, "/api/presentations", Some(&cookie), Some(body.clone()), KEY).await;
    let again = app.request(Method::POST, "/api/presentations", Some(&cookie), Some(body), KEY).await;
    assert_eq!((first.status, again.status), (StatusCode::CREATED, StatusCode::CREATED));
    assert_eq!(first.body, again.body);
    assert_eq!(app.get("/api/presentations", Some(&cookie)).await.json()["presentations"].as_array().unwrap().len(), 1);
}

#[tokio::test]
async fn presentations_delete() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    app.fakes.songs.insert(song_doc("s1", "One", "ativa"));
    let id = app
        .post("/api/presentations", Some(&cookie), json!({"name": "A", "songs": [{"songId": "s1", "order": 1}]}))
        .await
        .json()["presentation"]["id"]
        .as_str()
        .unwrap()
        .to_string();
    assert_eq!(app.delete("/api/presentations", Some(&cookie)).await.status, StatusCode::BAD_REQUEST);
    let path = format!("/api/presentations?id={id}");
    let r = app.delete(&path, Some(&cookie)).await;
    assert_eq!((r.status, r.json()["deleted"].clone()), (StatusCode::OK, json!(true)));
    assert!(app.get("/api/presentations", Some(&cookie)).await.json()["presentations"].as_array().unwrap().is_empty());
    assert!(app.fakes.songs.get("s1").is_some(), "deleting a presentation keeps its songs");
    assert_eq!(app.delete(&path, Some(&cookie)).await.json()["deleted"], json!(false));
}

// ---------------------------------------------------------------- songs

#[tokio::test]
async fn songs_create_and_update() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let created = app.post("/api/songs", Some(&cookie), json!({"title": "  Amazing Grace "})).await;
    assert_eq!(created.status, StatusCode::CREATED);
    let song = created.json()["song"].clone();
    assert_eq!(song["title"], "Amazing Grace");
    assert_eq!(song["titleNorm"], "amazing grace");
    assert_eq!(song["presentationId"], "");
    assert_eq!(song["published"], true);
    assert_eq!(song["status"], "ativa");
    assert_eq!(song["note"], Value::Null);
    assert_eq!(song["deleteAt"], Value::Null);
    assert_eq!(song["files"], json!([]));
    assert!(song.get("_id").is_none());

    let id = song["id"].as_str().unwrap();
    let updated = app
        .post("/api/songs", Some(&cookie), json!({"id": id, "title": "Amazing Grace (arr.)", "note": "slow", "published": false}))
        .await;
    assert_eq!(updated.status, StatusCode::OK);
    let song = updated.json()["song"].clone();
    assert_eq!((song["title"].clone(), song["note"].clone(), song["published"].clone()), (json!("Amazing Grace (arr.)"), json!("slow"), json!(false)));
    assert_eq!(app.fakes.songs.len(), 1);
}

#[tokio::test]
async fn songs_create_ignores_client_supplied_files() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let r = app
        .post(
            "/api/songs",
            Some(&cookie),
            json!({"title": "A", "files": [{"id": "f", "type": "pdf", "sizeBytes": 1, "storageKey": "cccccccccccccccccccccccc", "active": true}]}),
        )
        .await;
    assert_eq!(r.status, StatusCode::CREATED);
    assert_eq!(r.json()["song"]["files"], json!([]));
}

#[tokio::test]
async fn songs_update_never_touches_files() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    app.fakes.songs.insert(song_doc("s1", "One", "ativa"));
    let r = app.post("/api/songs", Some(&cookie), json!({"id": "s1", "title": "One v2", "files": []})).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["song"]["files"].as_array().unwrap().len(), 2);
}

#[tokio::test]
async fn songs_validation_and_conflict() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    for (body, message) in [
        (json!({}), "Song title is required"),
        (json!({"title": "   "}), "Song title is required"),
        (json!({"title": 3}), "Song title is required"),
        (json!({"title": "A", "activeFrom": "2027-1-1"}), "Active period dates must follow YYYY-MM-DD"),
        (json!({"title": "A", "activeUntil": 4}), "Active period dates must follow YYYY-MM-DD"),
        (
            json!({"title": "A", "activeFrom": "2027-02-02", "activeUntil": "2027-02-01"}),
            "activeUntil cannot be earlier than activeFrom",
        ),
    ] {
        let r = app.post("/api/songs", Some(&cookie), body.clone()).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{body}");
        assert_eq!(r.json()["error"], message, "{body}");
    }
    let r = app.raw(Method::POST, "/api/songs", Some(&cookie), "nope").await;
    assert_eq!(r.json()["error"], "Invalid JSON payload");
    for body in [json!({"title": {"$gt": ""}}), json!({"title": "A", "a.b": 1}), json!({"title": "A", "note": {"$set": 1}})] {
        assert_eq!(app.post("/api/songs", Some(&cookie), body.clone()).await.status, StatusCode::BAD_REQUEST, "{body}");
    }
    assert!(app.fakes.songs.is_empty());

    app.post("/api/songs", Some(&cookie), json!({"title": "Ação de Graças"})).await;
    let dup = app.post("/api/songs", Some(&cookie), json!({"title": "acao de gracas"})).await;
    assert_eq!(dup.status, StatusCode::CONFLICT);
    assert_eq!(dup.json()["error"], "A song with title \"acao de gracas\" already exists in the library.");
}

#[tokio::test]
async fn songs_post_access_and_idempotency() {
    let app = CatalogApp::new();
    assert_eq!(app.post("/api/songs", None, json!({"title": "A"})).await.status, StatusCode::UNAUTHORIZED);
    let chorister = app.chorister().await;
    assert_eq!(app.post("/api/songs", Some(&chorister), json!({"title": "A"})).await.status, StatusCode::FORBIDDEN);
    let in_mode = app.conductor_in_chorister_mode().await;
    assert_eq!(app.post("/api/songs", Some(&in_mode), json!({"title": "A"})).await.status, StatusCode::FORBIDDEN);

    let cookie = app.conductor().await;
    let body = json!({"title": "Once"});
    let first = app.request(Method::POST, "/api/songs", Some(&cookie), Some(body.clone()), KEY).await;
    let again = app.request(Method::POST, "/api/songs", Some(&cookie), Some(body), KEY).await;
    assert_eq!((first.status, again.status), (StatusCode::CREATED, StatusCode::CREATED));
    assert_eq!(first.body, again.body, "the second call replays the first response");
    assert_eq!(again.header("idempotent-replay").as_deref(), Some("true"));
    assert_eq!(app.fakes.songs.len(), 1);
    let other = app.request(Method::POST, "/api/songs", Some(&cookie), Some(json!({"title": "Other"})), KEY).await;
    assert_eq!(other.status, StatusCode::UNPROCESSABLE_ENTITY);
}

#[tokio::test]
async fn songs_list_for_conductor_and_trash_filters() {
    let app = CatalogApp::new();
    assert_eq!(app.get("/api/songs", None).await.status, StatusCode::UNAUTHORIZED);
    let cookie = app.conductor().await;
    let a = app.post("/api/songs", Some(&cookie), json!({"title": "A"})).await.json()["song"]["id"].as_str().unwrap().to_string();
    app.clock.advance(time::Duration::minutes(1));
    app.post("/api/songs", Some(&cookie), json!({"title": "B", "status": "rascunho"})).await;

    let list = app.get("/api/songs", Some(&cookie)).await.json();
    let titles: Vec<_> = list["songs"].as_array().unwrap().iter().map(|s| s["title"].as_str().unwrap().to_string()).collect();
    assert_eq!(titles, ["B", "A"], "newest first, drafts included for the conductor");

    app.delete(&format!("/api/songs/{a}"), Some(&cookie)).await;
    assert_eq!(app.get("/api/songs", Some(&cookie)).await.json()["songs"].as_array().unwrap().len(), 1);
    assert_eq!(app.get("/api/songs?trashOnly=true", Some(&cookie)).await.json()["songs"].as_array().unwrap().len(), 1);
    assert_eq!(app.get("/api/songs?includeTrash=true", Some(&cookie)).await.json()["songs"].as_array().unwrap().len(), 2);
}

#[tokio::test]
async fn songs_list_for_chorister_hides_drafts_trash_and_inactive_files() {
    let app = CatalogApp::new();
    app.fakes.songs.insert(song_doc("live", "Live", "ativa"));
    app.fakes.songs.insert(song_doc("draft", "Draft", "rascunho"));
    app.fakes.songs.insert(song_doc("avail", "Available", "disponivel"));
    let mut trashed = song_doc("gone", "Gone", "ativa");
    trashed.delete_at = Some("2027-03-01T00:00:00.000Z".into());
    app.fakes.songs.insert(trashed);

    let chorister = app.chorister().await;
    let r = app.get("/api/songs", Some(&chorister)).await.json();
    let mut ids: Vec<_> = r["songs"].as_array().unwrap().iter().map(|s| s["id"].as_str().unwrap().to_string()).collect();
    ids.sort();
    assert_eq!(ids, ["avail", "live"]);
    let live = r["songs"].as_array().unwrap().iter().find(|s| s["id"] == "live").unwrap();
    assert_eq!(live["files"].as_array().unwrap().len(), 1, "only the active file");
    assert_eq!(live["files"][0]["active"], true);

    let only_active = app.get("/api/songs?onlyActive=true", Some(&chorister)).await.json();
    assert_eq!(only_active["songs"].as_array().unwrap().len(), 1);
    // trash flags do not widen the chorister view
    let trash = app.get("/api/songs?trashOnly=true&includeTrash=true", Some(&chorister)).await.json();
    assert_eq!(trash["songs"].as_array().unwrap().len(), 2);

    // the conductor can ask for the chorister view
    let cookie = app.conductor().await;
    let forced = app.get("/api/songs?audience=chorister", Some(&cookie)).await.json();
    assert_eq!(forced["songs"].as_array().unwrap().len(), 2);
    let in_mode = app.conductor_in_chorister_mode().await;
    assert_eq!(app.get("/api/songs", Some(&in_mode)).await.json()["songs"].as_array().unwrap().len(), 2);
}

#[tokio::test]
async fn songs_get_by_id() {
    let app = CatalogApp::new();
    app.fakes.songs.insert(song_doc("live", "Live", "ativa"));
    app.fakes.songs.insert(song_doc("draft", "Draft", "rascunho"));
    assert_eq!(app.get("/api/songs/live", None).await.status, StatusCode::UNAUTHORIZED);

    let cookie = app.conductor().await;
    let r = app.get("/api/songs/draft", Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["song"]["files"].as_array().unwrap().len(), 2);
    let missing = app.get("/api/songs/nope", Some(&cookie)).await;
    assert_eq!((missing.status, missing.json()["error"].clone()), (StatusCode::NOT_FOUND, json!("Song not found")));

    let chorister = app.chorister().await;
    let live = app.get("/api/songs/live", Some(&chorister)).await;
    assert_eq!(live.status, StatusCode::OK);
    assert_eq!(live.json()["song"]["files"].as_array().unwrap().len(), 1);
    assert_eq!(app.get("/api/songs/draft", Some(&chorister)).await.status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn songs_soft_delete_and_restore() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let id = app.post("/api/songs", Some(&cookie), json!({"title": "A"})).await.json()["song"]["id"].as_str().unwrap().to_string();
    let path = format!("/api/songs/{id}");

    assert_eq!(app.delete(&path, None).await.status, StatusCode::UNAUTHORIZED);
    let chorister = app.chorister().await;
    assert_eq!(app.delete(&path, Some(&chorister)).await.status, StatusCode::FORBIDDEN);
    assert_eq!(app.patch(&path, Some(&chorister), json!({"action": "restore"})).await.status, StatusCode::FORBIDDEN);
    assert_eq!(app.patch(&path, None, json!({"action": "restore"})).await.status, StatusCode::UNAUTHORIZED);

    let trashed = app.delete(&path, Some(&cookie)).await;
    assert_eq!(trashed.status, StatusCode::OK);
    assert_eq!(trashed.json()["song"]["deleteAt"], "2027-02-14T08:00:00.000Z", "now + 30 days");
    // soft delete: the document and its files stay
    assert!(app.fakes.songs.get(&id).is_some());
    // repeating the call is safe
    assert_eq!(app.delete(&path, Some(&cookie)).await.status, StatusCode::OK);

    let restored = app.patch(&path, Some(&cookie), json!({"action": "restore"})).await;
    assert_eq!(restored.status, StatusCode::OK);
    assert_eq!(restored.json()["song"]["deleteAt"], Value::Null);
    assert_eq!(app.patch(&path, Some(&cookie), json!({"action": "restore"})).await.status, StatusCode::OK);
}

#[tokio::test]
async fn songs_patch_and_delete_errors() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    let r = app.delete("/api/songs/nope", Some(&cookie)).await;
    assert_eq!((r.status, r.json()["error"].clone()), (StatusCode::NOT_FOUND, json!("Song not found")));
    let r = app.patch("/api/songs/nope", Some(&cookie), json!({"action": "restore"})).await;
    assert_eq!(r.status, StatusCode::NOT_FOUND);

    app.fakes.songs.insert(song_doc("s1", "One", "ativa"));
    for body in [json!({}), json!({"action": "explode"})] {
        let r = app.patch("/api/songs/s1", Some(&cookie), body).await;
        assert_eq!((r.status, r.json()["error"].clone()), (StatusCode::BAD_REQUEST, json!("Unsupported action")));
    }
    let r = app.raw(Method::PATCH, "/api/songs/s1", Some(&cookie), "x").await;
    assert_eq!(r.json()["error"], "Invalid JSON payload");
    assert_eq!(app.patch("/api/songs/s1", Some(&cookie), json!({"action": {"$ne": 1}})).await.status, StatusCode::BAD_REQUEST);
}

// ---------------------------------------------------------------- storage usage and trash purge

#[tokio::test]
async fn storage_usage_reports_total_and_limits() {
    let app = CatalogApp::new();
    assert_eq!(app.get("/api/storage/usage", None).await.status, StatusCode::UNAUTHORIZED);
    let chorister = app.chorister().await;
    assert_eq!(app.get("/api/storage/usage", Some(&chorister)).await.status, StatusCode::FORBIDDEN);

    app.fakes.files.put("aaaaaaaaaaaaaaaaaaaaaaaa", 1000);
    app.fakes.files.put("bbbbbbbbbbbbbbbbbbbbbbbb", 234);
    let cookie = app.conductor().await;
    let r = app.get("/api/storage/usage", Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json(), json!({"totalBytes": 1234, "limitBytes": 314_572_800u64, "warnPercent": 80}));
}

#[tokio::test]
async fn storage_usage_never_blocks_above_the_limit() {
    let app = CatalogApp::with_limits(StorageLimits { limit_bytes: 100, warn_percent: 50 });
    app.fakes.files.put("aaaaaaaaaaaaaaaaaaaaaaaa", 5000);
    let cookie = app.conductor().await;
    let r = app.get("/api/storage/usage", Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json(), json!({"totalBytes": 5000, "limitBytes": 100, "warnPercent": 50}));
    // writes still work above the limit
    assert_eq!(app.post("/api/songs", Some(&cookie), json!({"title": "A"})).await.status, StatusCode::CREATED);
}

#[tokio::test]
async fn trash_purge_access_and_body_rules() {
    let app = CatalogApp::new();
    assert_eq!(app.post("/api/trash/purge", None, json!({})).await.status, StatusCode::UNAUTHORIZED);
    let chorister = app.chorister().await;
    assert_eq!(app.post("/api/trash/purge", Some(&chorister), json!({})).await.status, StatusCode::FORBIDDEN);

    let cookie = app.conductor().await;
    let r = app.raw(Method::POST, "/api/trash/purge", Some(&cookie), "").await;
    assert_eq!((r.status, r.json()), (StatusCode::OK, json!({"purgedCount": 0, "purgedIds": []})));
    let r = app.raw(Method::POST, "/api/trash/purge", Some(&cookie), "{").await;
    assert_eq!((r.status, r.json()["error"].clone()), (StatusCode::BAD_REQUEST, json!("Invalid JSON payload")));
    for body in [json!({"ids": {"$ne": 1}}), json!({"ids": "x"}), json!({"choirId": {"$gt": ""}})] {
        assert_eq!(app.post("/api/trash/purge", Some(&cookie), body.clone()).await.status, StatusCode::BAD_REQUEST, "{body}");
    }
}

#[tokio::test]
async fn trash_purge_deletes_trashed_songs_and_their_files() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    app.fakes.files.put("aaaaaaaaaaaaaaaaaaaaaaaa", 10);
    app.fakes.files.put("bbbbbbbbbbbbbbbbbbbbbbbb", 20);
    app.fakes.files.put("cccccccccccccccccccccccc", 30);
    app.fakes.songs.insert(song_doc("trashed", "Trashed", "ativa"));
    app.fakes.songs.insert(song_doc("live", "Live", "ativa"));
    app.delete("/api/songs/trashed", Some(&cookie)).await;

    let r = app.post("/api/trash/purge", Some(&cookie), json!({"ids": ["trashed", "live", "ghost"]})).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json(), json!({"purgedCount": 1, "purgedIds": ["trashed"]}));
    assert!(app.fakes.songs.get("trashed").is_none());
    assert!(app.fakes.songs.get("live").is_some(), "a song outside the trash is never purged");
    assert!(!app.fakes.files.contains("aaaaaaaaaaaaaaaaaaaaaaaa") && !app.fakes.files.contains("bbbbbbbbbbbbbbbbbbbbbbbb"));
    assert!(app.fakes.files.contains("cccccccccccccccccccccccc"), "files of other songs stay");

    // repeating the call is safe
    let again = app.post("/api/trash/purge", Some(&cookie), json!({"ids": ["trashed"]})).await;
    assert_eq!(again.json(), json!({"purgedCount": 0, "purgedIds": []}));
}

#[tokio::test]
async fn trash_purge_expired_follows_the_clock() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    app.fakes.songs.insert(song_doc("old", "Old", "ativa"));
    app.fakes.songs.insert(song_doc("new", "New", "ativa"));
    app.delete("/api/songs/old", Some(&cookie)).await;
    // A web session ends after 15 minutes without use, so each step logs in again.
    app.clock.advance(time::Duration::days(20));
    let cookie = app.conductor().await;
    app.delete("/api/songs/new", Some(&cookie)).await;

    let none = app.post("/api/trash/purge", Some(&cookie), json!({"purgeExpired": true})).await;
    assert_eq!(none.json()["purgedCount"], 0, "nothing expired after 20 days");

    app.clock.advance(time::Duration::days(11));
    let cookie = app.conductor().await;
    let r = app.post("/api/trash/purge", Some(&cookie), json!({"purgeExpired": true})).await;
    assert_eq!(r.json(), json!({"purgedCount": 1, "purgedIds": ["old"]}));
    assert!(app.fakes.songs.get("new").is_some());
}

// ---------------------------------------------------------------- failures

#[tokio::test]
async fn repository_failure_gives_a_generic_500() {
    let app = CatalogApp::new();
    let cookie = app.conductor().await;
    app.fakes.songs.fault.set(true);
    app.fakes.notices.fault.set(true);
    app.fakes.files.fault.set(true);
    for path in ["/api/songs", "/api/notices", "/api/storage/usage"] {
        let r = app.get(path, Some(&cookie)).await;
        assert_eq!(r.status, StatusCode::INTERNAL_SERVER_ERROR, "{path}");
        assert_eq!(r.json()["error"], "Internal server error");
        let text = r.text();
        assert!(!text.contains("27017") && !text.contains("secret-host") && !text.to_lowercase().contains("mongo"));
    }
    let r = app.post("/api/songs", Some(&cookie), json!({"title": "A"})).await;
    assert_eq!(r.status, StatusCode::INTERNAL_SERVER_ERROR);
}

#[tokio::test]
async fn expired_or_unknown_session_gives_401_on_every_catalog_route() {
    let app = CatalogApp::new();
    let ghost = "coral_session=not-a-real-session";
    for (method, path) in [
        (Method::GET, "/api/choir"),
        (Method::POST, "/api/choir"),
        (Method::PATCH, "/api/choir"),
        (Method::GET, "/api/notices"),
        (Method::POST, "/api/notices"),
        (Method::DELETE, "/api/notices?id=x"),
        (Method::GET, "/api/presentations"),
        (Method::POST, "/api/presentations"),
        (Method::DELETE, "/api/presentations?id=x"),
        (Method::GET, "/api/songs"),
        (Method::POST, "/api/songs"),
        (Method::GET, "/api/songs/x"),
        (Method::PATCH, "/api/songs/x"),
        (Method::DELETE, "/api/songs/x"),
        (Method::GET, "/api/storage/usage"),
        (Method::POST, "/api/trash/purge"),
    ] {
        let r = app.request(method.clone(), path, Some(ghost), Some(json!({})), &[]).await;
        assert_eq!(r.status, StatusCode::UNAUTHORIZED, "{method} {path}");
        let anonymous = app.request(method.clone(), path, None, Some(json!({})), &[]).await;
        assert_eq!(anonymous.status, StatusCode::UNAUTHORIZED, "{method} {path}");
    }
}
