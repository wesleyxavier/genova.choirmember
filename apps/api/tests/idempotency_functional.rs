mod common;

use std::sync::atomic::Ordering;
use std::sync::{Arc, Mutex};

use axum::http::{Method, StatusCode};
use common::*;
use serde_json::json;
use time::Duration;

const KEY: &[(&str, &str)] = &[("idempotency-key", "key-1")];

#[tokio::test]
async fn uc11_same_key_and_body_replays_the_response_and_creates_one_record() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let body = json!({"title": "Amazing Grace"});
    let first = app.write(Method::POST, "/api/songs", Some(&cookie), body.clone(), KEY).await;
    let second = app.write(Method::POST, "/api/songs", Some(&cookie), body, KEY).await;
    assert_eq!(first.status, StatusCode::CREATED);
    assert_eq!(second.status, StatusCode::CREATED);
    assert_eq!(first.body, second.body);
    assert_eq!(second.header("idempotent-replay").as_deref(), Some("true"));
    assert!(first.header("idempotent-replay").is_none());
    assert_eq!(app.songs.load(Ordering::SeqCst), 1);
}

#[tokio::test]
async fn uc11_same_key_with_another_body_returns_422_and_creates_nothing() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    app.write(Method::POST, "/api/songs", Some(&cookie), json!({"title": "A"}), KEY).await;
    let r = app.write(Method::POST, "/api/songs", Some(&cookie), json!({"title": "B"}), KEY).await;
    assert_eq!(r.status, StatusCode::UNPROCESSABLE_ENTITY);
    assert_eq!(app.songs.load(Ordering::SeqCst), 1);
}

#[tokio::test]
async fn uc11_without_key_every_post_creates() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    app.post("/api/songs", Some(&cookie), json!({"title": "A"})).await;
    app.post("/api/songs", Some(&cookie), json!({"title": "A"})).await;
    assert_eq!(app.songs.load(Ordering::SeqCst), 2);
}

#[tokio::test]
async fn uc11_same_key_on_another_route_does_not_reuse_the_response() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    app.write(Method::POST, "/api/songs", Some(&cookie), json!({}), KEY).await;
    let r = app.write(Method::POST, "/api/notices", Some(&cookie), json!({}), KEY).await;
    assert_eq!(r.status, StatusCode::CREATED);
    assert!(r.header("idempotent-replay").is_none());
    assert_eq!(app.notices.load(Ordering::SeqCst), 1);
}

#[tokio::test]
async fn uc11_expired_key_runs_the_handler_again() {
    let app = TestApp::new();
    let cookie = app.login_conductor("pwa_standalone").await;
    app.write(Method::POST, "/api/songs", Some(&cookie), json!({}), KEY).await;
    app.clock.advance(Duration::hours(25));
    let r = app.write(Method::POST, "/api/songs", Some(&cookie), json!({}), KEY).await;
    assert_eq!(r.status, StatusCode::CREATED);
    assert_eq!(app.songs.load(Ordering::SeqCst), 2);
}

#[tokio::test]
async fn uc11_key_inside_24_hours_still_replays() {
    let app = TestApp::new();
    let cookie = app.login_conductor("pwa_standalone").await;
    app.write(Method::POST, "/api/songs", Some(&cookie), json!({}), KEY).await;
    app.clock.advance(Duration::hours(23));
    app.write(Method::POST, "/api/songs", Some(&cookie), json!({}), KEY).await;
    assert_eq!(app.songs.load(Ordering::SeqCst), 1);
}

#[tokio::test]
async fn uc11_concurrent_duplicates_run_the_handler_once() {
    let app = Arc::new(TestApp::new());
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
}

#[tokio::test]
async fn uc11_failed_request_releases_the_key_so_a_retry_can_succeed() {
    let app = TestApp::new();
    let chorister = app.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_B).await;
    let denied = app.write(Method::POST, "/api/songs", Some(&chorister), json!({}), KEY).await;
    assert_eq!(denied.status, StatusCode::FORBIDDEN);
    // a 403 must not be replayed forever for the same user: the key is free again
    let again = app.write(Method::POST, "/api/songs", Some(&chorister), json!({}), KEY).await;
    assert_eq!(again.status, StatusCode::FORBIDDEN);
    assert!(again.header("idempotent-replay").is_none());
}

#[tokio::test]
async fn uc11_without_session_the_handler_answers_401() {
    let app = TestApp::new();
    let r = app.write(Method::POST, "/api/songs", None, json!({}), KEY).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn uc11_invalid_key_returns_400() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let r = app
        .write(Method::POST, "/api/songs", Some(&cookie), json!({}), &[("idempotency-key", "has spaces")])
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(app.songs.load(Ordering::SeqCst), 0);
}

#[tokio::test]
async fn uc11_delete_twice_ends_in_the_same_state_without_500() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let a = app.write(Method::DELETE, "/api/trash/purge", Some(&cookie), json!({}), &[]).await;
    let b = app.write(Method::DELETE, "/api/trash/purge", Some(&cookie), json!({}), &[]).await;
    assert_eq!(a.status, StatusCode::NO_CONTENT);
    assert_eq!(b.status, StatusCode::NO_CONTENT);
}

// ---- UC-12: logs never carry the PIN, cookie or secret ----

#[derive(Clone, Default)]
struct LogBuffer(Arc<Mutex<Vec<u8>>>);

impl std::io::Write for LogBuffer {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        self.0.lock().unwrap().extend_from_slice(buf);
        Ok(buf.len())
    }
    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

impl<'a> tracing_subscriber::fmt::MakeWriter<'a> for LogBuffer {
    type Writer = LogBuffer;
    fn make_writer(&'a self) -> Self::Writer {
        self.clone()
    }
}

#[tokio::test]
async fn uc12_logs_do_not_contain_pin_cookie_or_secret() {
    let logs = LogBuffer::default();
    let subscriber = tracing_subscriber::fmt()
        .with_writer(logs.clone())
        .with_max_level(tracing::Level::TRACE)
        .finish();
    let _guard = tracing::subscriber::set_default(subscriber);

    let app = TestApp::new();
    let wrong_pin = "wrong-pin-987654";
    app.login_raw(REGENTE_EMAIL, wrong_pin, "web", DEVICE_A, None).await;
    let cookie = app.login_conductor("web").await;
    app.sessions.set_failing(true);
    app.get("/api/songs", Some(&cookie)).await; // forces an internal error log

    let text = String::from_utf8(logs.0.lock().unwrap().clone()).unwrap();
    assert!(!text.is_empty(), "the internal error must be logged");
    for secret in [wrong_pin, REGENTE_PIN, CORALISTA_PIN, SECRET, cookie.trim_start_matches("coral_session=")] {
        assert!(!text.contains(secret), "log leaked a secret: {secret}");
    }
}
