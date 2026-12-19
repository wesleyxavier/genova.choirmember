//! Integration tests against a real MongoDB (Testcontainers). Needs Docker.

mod common;

use std::sync::atomic::Ordering;
use std::sync::Arc;

use api::application::clock::FakeClock;
use api::application::ports::SessionRepository;
use api::di::Ports;
use api::infrastructure::memory::InMemorySessionRepository;
use api::infrastructure::mongo::{
    self, MongoIdempotencyStore, MongoRateLimitStore, MongoSessionRepository,
};
use axum::http::{Method, StatusCode};
use common::*;
use mongodb::bson::{doc, Document};
use mongodb::Database;
use serde_json::json;
use testcontainers::runners::AsyncRunner;
use testcontainers::{ContainerAsync, ImageExt};
use testcontainers_modules::mongo::Mongo;
use time::Duration;

struct Env {
    _container: ContainerAsync<Mongo>,
    uri: String,
    db: Database,
}

async fn start_mongo() -> Env {
    let container = Mongo::default().with_tag("7").start().await.expect("start mongo (is Docker running?)");
    let port = container.get_host_port_ipv4(27017).await.unwrap();
    let uri = format!("mongodb://127.0.0.1:{port}/choirmember_test");
    let db = mongo::connect(&uri).await.expect("connect");
    mongo::ensure_indexes(&db).await.expect("indexes");
    Env { _container: container, uri, db }
}

/// App wired to the real MongoDB repositories and a fake clock.
fn app_on(db: &Database, config: api::config::Config, clock: FakeClock) -> TestApp {
    let ports = Ports {
        sessions: Arc::new(MongoSessionRepository::new(db)),
        rate_limits: Arc::new(MongoRateLimitStore::new(db)),
        idempotency: Arc::new(MongoIdempotencyStore::new(db)),
        clock: Arc::new(clock.clone()),
    };
    TestApp::with_ports(config, clock, Arc::new(InMemorySessionRepository::default()), ports)
}

fn new_app(env: &Env) -> TestApp {
    app_on(&env.db, config_with(&[]), FakeClock::new(start_time()))
}

async fn all(db: &Database, collection: &str) -> Vec<Document> {
    use futures_util_shim::collect;
    collect(db.collection::<Document>(collection)).await
}

mod futures_util_shim {
    use mongodb::bson::Document;
    use mongodb::Collection;

    pub async fn collect(col: Collection<Document>) -> Vec<Document> {
        let mut cursor = col.find(mongodb::bson::doc! {}).await.unwrap();
        let mut out = Vec::new();
        while cursor.advance().await.unwrap() {
            out.push(cursor.deserialize_current().unwrap());
        }
        out
    }
}

#[tokio::test]
async fn login_stores_one_session_without_the_cookie_in_clear() {
    let env = start_mongo().await;
    let app = new_app(&env);
    let cookie = app.login_conductor("web").await;
    let raw = cookie.trim_start_matches("coral_session=").to_string();

    let docs = all(&env.db, "sessions").await;
    assert_eq!(docs.len(), 1);
    let session = &docs[0];
    for field in ["client_mode", "device_id", "last_activity_at", "expires_at", "email", "role", "mode", "created_at"] {
        assert!(session.contains_key(field), "missing {field}");
    }
    assert_eq!(session.get_str("client_mode").unwrap(), "web");
    assert_eq!(session.get_str("device_id").unwrap(), DEVICE_A);
    assert_ne!(session.get_str("_id").unwrap(), raw);
    assert_eq!(session.get_str("_id").unwrap().len(), 64, "hex HMAC-SHA256");
    assert!(!session.to_string().contains(&raw), "the database must not hold the cookie in clear");
}

#[tokio::test]
async fn indexes_unique_email_device_and_ttl_exist() {
    let env = start_mongo().await;
    let names = env.db.collection::<Document>("sessions").list_index_names().await.unwrap();
    assert!(names.contains(&"email_device_id_unique".to_string()), "{names:?}");
    assert!(names.contains(&"expires_at_ttl".to_string()), "{names:?}");
    let idem = env.db.collection::<Document>("idempotency_keys").list_index_names().await.unwrap();
    assert!(idem.contains(&"user_route_key_unique".to_string()) && idem.contains(&"expires_at_ttl".to_string()));
    let rate = env.db.collection::<Document>("auth_rate_limits").list_index_names().await.unwrap();
    assert!(rate.contains(&"expires_at_ttl".to_string()));

    // the unique index really rejects a second session for the same (email, device_id)
    let col = env.db.collection::<Document>("sessions");
    let base = doc! {"email": "a@b.c", "device_id": "d", "expires_at": mongodb::bson::DateTime::now()};
    let mut one = base.clone();
    one.insert("_id", "1");
    let mut two = base;
    two.insert("_id", "2");
    col.insert_one(one).await.unwrap();
    assert!(col.insert_one(two).await.is_err());
}

#[tokio::test]
async fn rate_limit_block_survives_an_api_restart() {
    let env = start_mongo().await;
    let clock = FakeClock::new(start_time());
    let first = app_on(&env.db, config_with(&[]), clock.clone());
    for _ in 0..5 {
        first.login_raw(REGENTE_EMAIL, "bad", "web", DEVICE_A, Some("10.0.0.1")).await;
    }
    drop(first);

    // "restart": a brand new app on the same database
    let second = app_on(&env.db, config_with(&[]), clock.clone());
    let r = second.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_A, Some("10.0.0.1")).await;
    assert_eq!(r.status, StatusCode::TOO_MANY_REQUESTS);
    // the stored key is hashed: no email in clear
    let docs = all(&env.db, "auth_rate_limits").await;
    assert_eq!(docs.len(), 1);
    assert!(!docs[0].to_string().contains(REGENTE_EMAIL));
    // another IP still enters
    let other = second.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_A, Some("10.0.0.2")).await;
    assert_eq!(other.status, StatusCode::OK);
    // the block expires with the clock
    clock.advance(Duration::seconds(61));
    let after = second.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_B, Some("10.0.0.1")).await;
    assert_eq!(after.status, StatusCode::OK);
}

#[tokio::test]
async fn concurrent_failures_never_lose_a_count() {
    let env = start_mongo().await;
    let app = Arc::new(new_app(&env));
    let mut tasks = Vec::new();
    for _ in 0..5 {
        let app = app.clone();
        tasks.push(tokio::spawn(async move {
            app.login_raw(REGENTE_EMAIL, "bad", "web", DEVICE_A, Some("10.0.0.9")).await.status
        }));
    }
    for t in tasks {
        t.await.unwrap();
    }
    let blocked = app.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_A, Some("10.0.0.9")).await;
    assert_eq!(blocked.status, StatusCode::TOO_MANY_REQUESTS);
}

#[tokio::test]
async fn session_cap_removes_the_least_recent_session() {
    let env = start_mongo().await;
    let app = app_on(&env.db, config_with(&[("MAX_SESSIONS_PER_ACCOUNT", "20")]), FakeClock::new(start_time()));
    let mut cookies = Vec::new();
    for _ in 0..20 {
        let device = uuid_v4();
        cookies.push(app.login(REGENTE_EMAIL, REGENTE_PIN, "pwa_standalone", &device).await);
        app.clock.advance(Duration::seconds(1));
    }
    assert_eq!(all(&env.db, "sessions").await.len(), 20);
    cookies.push(app.login(REGENTE_EMAIL, REGENTE_PIN, "pwa_standalone", &uuid_v4()).await);
    assert_eq!(all(&env.db, "sessions").await.len(), 20);
    assert_eq!(app.get("/api/auth/session", Some(&cookies[0])).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(app.get("/api/auth/session", Some(&cookies[1])).await.status, StatusCode::OK);
    assert_eq!(app.get("/api/auth/session", Some(&cookies[20])).await.status, StatusCode::OK);
}

fn uuid_v4() -> String {
    uuid::Uuid::new_v4().to_string()
}

#[tokio::test]
async fn web_inactivity_removes_the_session_document() {
    let env = start_mongo().await;
    let app = new_app(&env);
    let cookie = app.login_conductor("web").await;
    app.clock.advance(Duration::minutes(10));
    assert_eq!(app.get("/api/auth/session", Some(&cookie)).await.status, StatusCode::OK);
    app.clock.advance(Duration::minutes(16));
    assert_eq!(app.get("/api/auth/session", Some(&cookie)).await.status, StatusCode::UNAUTHORIZED);
    assert!(all(&env.db, "sessions").await.is_empty());
}

#[tokio::test]
async fn pwa_renewal_through_http_updates_expiry_once() {
    let env = start_mongo().await;
    let app = new_app(&env);
    let cookie = app.login_conductor("pwa_standalone").await;
    app.clock.advance(Duration::days(26));
    let (a, b) = tokio::join!(
        app.get("/api/auth/session", Some(&cookie)),
        app.get("/api/auth/session", Some(&cookie))
    );
    assert_eq!(a.status, StatusCode::OK);
    assert_eq!(b.status, StatusCode::OK);
    assert_eq!(a.json()["expiresAt"], b.json()["expiresAt"]);
    let docs = all(&env.db, "sessions").await;
    let expires = docs[0].get_datetime("expires_at").unwrap().timestamp_millis();
    let expected = ((start_time() + Duration::days(26) + Duration::days(30)).unix_timestamp()) * 1000;
    assert_eq!(expires, expected);
}

#[tokio::test]
async fn simultaneous_renewals_apply_a_single_winner() {
    let env = start_mongo().await;
    let repo = MongoSessionRepository::new(&env.db);
    let now = start_time();
    let session = api::domain::session::Session {
        id_hash: "h".repeat(64),
        role: api::domain::session::Role::Conductor,
        mode: api::domain::session::Role::Conductor,
        email: "a@b.c".into(),
        client_mode: api::domain::session::ClientMode::PwaStandalone,
        device_id: DEVICE_A.into(),
        created_at: now,
        last_activity_at: now,
        expires_at: now + Duration::days(4),
    };
    repo.create(&session, 20).await.unwrap();
    let r1 = api::domain::session::Renewal { from: session.expires_at, to: now + Duration::days(30) };
    let r2 = api::domain::session::Renewal { from: session.expires_at, to: now + Duration::days(31) };
    let (a, b) = tokio::join!(
        repo.touch(&session.id_hash, now, Some(r1)),
        repo.touch(&session.id_hash, now, Some(r2))
    );
    let (a, b) = (a.unwrap().unwrap(), b.unwrap().unwrap());
    let stored = repo.find(&session.id_hash).await.unwrap().unwrap();
    assert!(stored.expires_at == r1.to || stored.expires_at == r2.to);
    assert_eq!(a.expires_at, stored.expires_at);
    assert_eq!(b.expires_at, stored.expires_at);
}

#[tokio::test]
async fn logout_deletes_the_document_and_revokes_the_cookie() {
    let env = start_mongo().await;
    let app = new_app(&env);
    let cookie = app.login_conductor("web").await;
    assert_eq!(app.post("/api/auth/logout", Some(&cookie), json!({})).await.status, StatusCode::NO_CONTENT);
    assert!(all(&env.db, "sessions").await.is_empty());
    assert_eq!(app.get("/api/auth/session", Some(&cookie)).await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn chorister_session_cannot_change_data() {
    let env = start_mongo().await;
    let app = new_app(&env);
    let cookie = app.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    let r = app.post("/api/songs", Some(&cookie), json!({"title": "x"})).await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
    assert!(all(&env.db, "songs").await.is_empty());
}

#[tokio::test]
async fn nosql_operator_returns_400_and_touches_nothing() {
    let env = start_mongo().await;
    let app = new_app(&env);
    let r = app
        .post("/api/auth/login", None, json!({"email": {"$gt": ""}, "pin": "x", "client_mode": "web", "device_id": DEVICE_A}))
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert!(all(&env.db, "sessions").await.is_empty());
    assert!(all(&env.db, "auth_rate_limits").await.is_empty());
}

// ---------------- UC-11 integration ----------------

const KEY: &[(&str, &str)] = &[("idempotency-key", "k-1")];

#[tokio::test]
async fn two_simultaneous_posts_with_the_same_key_create_one_record() {
    let env = start_mongo().await;
    let app = Arc::new(new_app(&env));
    let cookie = app.login_conductor("web").await;
    let mut tasks = Vec::new();
    for _ in 0..2 {
        let app = app.clone();
        let cookie = cookie.clone();
        tasks.push(tokio::spawn(async move {
            app.write(Method::POST, "/api/songs", Some(&cookie), json!({"title": "A"}), KEY).await.status
        }));
    }
    let mut statuses = Vec::new();
    for t in tasks {
        statuses.push(t.await.unwrap());
    }
    statuses.sort();
    assert_eq!(statuses, vec![StatusCode::CREATED, StatusCode::CONFLICT]);
    assert_eq!(app.songs.load(Ordering::SeqCst), 1);
    assert_eq!(all(&env.db, "idempotency_keys").await.len(), 1);
}

#[tokio::test]
async fn replay_and_body_mismatch_work_on_mongo() {
    let env = start_mongo().await;
    let app = new_app(&env);
    let cookie = app.login_conductor("web").await;
    let first = app.write(Method::POST, "/api/songs", Some(&cookie), json!({"t": 1}), KEY).await;
    let again = app.write(Method::POST, "/api/songs", Some(&cookie), json!({"t": 1}), KEY).await;
    assert_eq!(first.body, again.body);
    assert_eq!(again.header("idempotent-replay").as_deref(), Some("true"));
    assert_eq!(app.songs.load(Ordering::SeqCst), 1);
    let other = app.write(Method::POST, "/api/songs", Some(&cookie), json!({"t": 2}), KEY).await;
    assert_eq!(other.status, StatusCode::UNPROCESSABLE_ENTITY);
    let docs = all(&env.db, "idempotency_keys").await;
    assert_eq!(docs[0].get_str("state").unwrap(), "done");
}

#[tokio::test]
async fn expired_key_is_replaced_even_before_the_ttl_monitor_runs() {
    let env = start_mongo().await;
    let app = new_app(&env);
    let cookie = app.login_conductor("pwa_standalone").await;
    app.write(Method::POST, "/api/songs", Some(&cookie), json!({}), KEY).await;
    app.clock.advance(Duration::hours(25));
    let r = app.write(Method::POST, "/api/songs", Some(&cookie), json!({}), KEY).await;
    assert_eq!(r.status, StatusCode::CREATED);
    assert!(r.header("idempotent-replay").is_none());
    assert_eq!(app.songs.load(Ordering::SeqCst), 2);
}

#[tokio::test]
async fn real_database_outage_returns_generic_500() {
    let env = start_mongo().await;
    let app = new_app(&env);
    let cookie = app.login_conductor("web").await;
    // stop the database: the next authenticated call must fail without leaking details
    env._container.stop().await.unwrap();
    let r = app.get("/api/songs", Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::INTERNAL_SERVER_ERROR);
    assert_eq!(r.json()["error"], "Internal server error");
    let text = r.text();
    assert!(!text.contains("27017") && !text.contains(&env.uri) && !text.to_lowercase().contains("mongo"));
}
