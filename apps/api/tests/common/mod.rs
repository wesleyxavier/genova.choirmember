#![allow(dead_code)]

use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

use api::application::clock::FakeClock;
use api::config::Config;
use api::di::{AppState, Ports};
use api::infrastructure::memory::{InMemoryIdempotencyStore, InMemoryRateLimitStore, InMemorySessionRepository};
use api::presentation::extractors::{AuthenticatedSession, RequireConductor};
use api::presentation::middleware::idempotency::idempotent;
use api::presentation::router::{build_router_with, upload_body_limit};
use axum::body::{Body, Bytes};
use axum::extract::ConnectInfo;
use axum::http::{header, HeaderMap, Method, Request, StatusCode};
use axum::routing::{delete, get, post};
use axum::{Json, Router};
use serde_json::{json, Value};
use time::OffsetDateTime;
use tower::util::ServiceExt;

pub const SECRET: &str = "test-session-secret-with-more-than-32-chars";
pub const APP_URL: &str = "http://localhost:3001";
pub const REGENTE_EMAIL: &str = "regente@teste.local";
pub const REGENTE_PIN: &str = "123456";
pub const CORALISTA_EMAIL: &str = "coral@teste.local";
pub const CORALISTA_PIN: &str = "654321";
pub const DEVICE_A: &str = "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e";
pub const DEVICE_B: &str = "7a1d2c3b-5e6f-4a8b-9c0d-1e2f3a4b5c6d";

pub fn start_time() -> OffsetDateTime {
    OffsetDateTime::from_unix_timestamp(1_800_000_000).unwrap()
}

pub fn config_with(extra: &[(&str, &str)]) -> Config {
    let mut map: HashMap<String, String> = [
        ("SESSION_SECRET", SECRET),
        ("APP_URL", APP_URL),
        ("REGENTE_EMAIL", REGENTE_EMAIL),
        ("REGENTE_PIN", REGENTE_PIN),
        ("CORALISTA_EMAIL", CORALISTA_EMAIL),
        ("CORALISTA_PIN", CORALISTA_PIN),
    ]
    .into_iter()
    .map(|(k, v)| (k.to_string(), v.to_string()))
    .collect();
    for (k, v) in extra {
        map.insert(k.to_string(), v.to_string());
    }
    Config::from_lookup(|name| map.get(name).cloned()).expect("valid test config")
}

pub struct TestApp {
    pub router: Router,
    pub clock: FakeClock,
    pub sessions: Arc<InMemorySessionRepository>,
    pub songs: Arc<AtomicUsize>,
    pub notices: Arc<AtomicUsize>,
    pub state: AppState,
    pub static_dir: tempfile::TempDir,
}

pub struct Response {
    pub status: StatusCode,
    pub headers: HeaderMap,
    pub body: Bytes,
}

impl Response {
    pub fn json(&self) -> Value {
        serde_json::from_slice(&self.body).unwrap_or(Value::Null)
    }

    pub fn text(&self) -> String {
        String::from_utf8_lossy(&self.body).into_owned()
    }

    pub fn set_cookies(&self) -> Vec<String> {
        self.headers
            .get_all(header::SET_COOKIE)
            .iter()
            .map(|v| v.to_str().unwrap().to_string())
            .collect()
    }

    pub fn cookie_value(&self, name: &str) -> Option<String> {
        self.set_cookies().into_iter().find_map(|c| {
            let first = c.split(';').next()?;
            let (k, v) = first.split_once('=')?;
            (k == name && !v.is_empty()).then(|| v.to_string())
        })
    }

    pub fn expires_cookie(&self, name: &str) -> bool {
        self.set_cookies()
            .iter()
            .any(|c| c.starts_with(&format!("{name}=;")) && c.contains("Max-Age=0"))
    }

    pub fn header(&self, name: &str) -> Option<String> {
        self.headers.get(name).map(|v| v.to_str().unwrap().to_string())
    }
}

impl TestApp {
    pub fn new() -> Self {
        Self::with_config(config_with(&[]))
    }

    pub fn with_config(config: Config) -> Self {
        let clock = FakeClock::new(start_time());
        let sessions = Arc::new(InMemorySessionRepository::default());
        let ports = Ports {
            sessions: sessions.clone(),
            rate_limits: Arc::new(InMemoryRateLimitStore::default()),
            idempotency: Arc::new(InMemoryIdempotencyStore::default()),
            clock: Arc::new(clock.clone()),
        };
        Self::with_ports(config, clock, sessions, ports)
    }

    /// `sessions` is only used by tests that inspect the in-memory store.
    pub fn with_ports(
        mut config: Config,
        clock: FakeClock,
        sessions: Arc<InMemorySessionRepository>,
        ports: Ports,
    ) -> Self {
        let static_dir = tempfile::tempdir().unwrap();
        std::fs::write(static_dir.path().join("index.html"), "<!doctype html><title>spa</title>").unwrap();
        std::fs::create_dir_all(static_dir.path().join("wasm")).unwrap();
        std::fs::write(static_dir.path().join("wasm/opus_encoder.wasm"), [0u8, 0x61, 0x73, 0x6d, 1, 0, 0, 0]).unwrap();
        std::fs::create_dir_all(static_dir.path().join("assets")).unwrap();
        std::fs::write(static_dir.path().join("assets/app.js"), "console.log(1)").unwrap();
        config.static_dir = static_dir.path().to_path_buf();

        let state = AppState::new(config, ports);
        let songs = Arc::new(AtomicUsize::new(0));
        let notices = Arc::new(AtomicUsize::new(0));
        let router = build_router_with(state.clone(), probe_routes(&state, songs.clone(), notices.clone()));
        Self { router, clock, sessions, songs, notices, state, static_dir }
    }

    pub async fn send(&self, request: Request<Body>) -> Response {
        let response = self.router.clone().oneshot(request).await.unwrap();
        let (parts, body) = response.into_parts();
        let body = axum::body::to_bytes(body, usize::MAX).await.unwrap();
        Response { status: parts.status, headers: parts.headers, body }
    }

    pub async fn get(&self, path: &str, cookie: Option<&str>) -> Response {
        let mut b = Request::builder().method(Method::GET).uri(path);
        if let Some(c) = cookie {
            b = b.header(header::COOKIE, c);
        }
        self.send(b.body(Body::empty()).unwrap()).await
    }

    /// `POST`/`DELETE` with a valid `Origin`.
    pub async fn write(&self, method: Method, path: &str, cookie: Option<&str>, body: Value, extra: &[(&str, &str)]) -> Response {
        let mut b = Request::builder()
            .method(method)
            .uri(path)
            .header(header::CONTENT_TYPE, "application/json");
        if !extra.iter().any(|(k, _)| k.eq_ignore_ascii_case("origin")) {
            b = b.header(header::ORIGIN, APP_URL);
        }
        if let Some(c) = cookie {
            b = b.header(header::COOKIE, c);
        }
        for (k, v) in extra {
            b = b.header(*k, *v);
        }
        self.send(b.body(Body::from(body.to_string())).unwrap()).await
    }

    pub async fn post(&self, path: &str, cookie: Option<&str>, body: Value) -> Response {
        self.write(Method::POST, path, cookie, body, &[]).await
    }

    pub async fn login_raw(&self, email: &str, pin: &str, client_mode: &str, device_id: &str, ip: Option<&str>) -> Response {
        let body = json!({"email": email, "pin": pin, "client_mode": client_mode, "device_id": device_id});
        let mut request = Request::builder()
            .method(Method::POST)
            .uri("/api/auth/login")
            .header(header::ORIGIN, APP_URL)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(body.to_string()))
            .unwrap();
        if let Some(ip) = ip {
            let addr: SocketAddr = format!("{ip}:5000").parse().unwrap();
            request.extensions_mut().insert(ConnectInfo(addr));
        }
        self.send(request).await
    }

    /// Logs in and returns the `Cookie` header value.
    pub async fn login(&self, email: &str, pin: &str, client_mode: &str, device_id: &str) -> String {
        let response = self.login_raw(email, pin, client_mode, device_id, None).await;
        assert_eq!(response.status, StatusCode::OK, "login failed: {}", response.text());
        format!("coral_session={}", response.cookie_value("coral_session").expect("session cookie"))
    }

    pub async fn login_conductor(&self, client_mode: &str) -> String {
        self.login(REGENTE_EMAIL, REGENTE_PIN, client_mode, DEVICE_A).await
    }
}

/// Stand-ins for the data routes (group 6): they exercise the extractors,
/// the idempotency middleware and the upload limit.
fn probe_routes(state: &AppState, songs: Arc<AtomicUsize>, notices: Arc<AtomicUsize>) -> Router<AppState> {
    let songs_post = songs.clone();
    let songs_get = songs.clone();
    let notices_post = notices.clone();
    Router::new()
        .route(
            "/api/songs",
            idempotent(
                post(move |RequireConductor(_): RequireConductor, body: Bytes| {
                    let songs = songs_post.clone();
                    async move {
                        tokio::time::sleep(std::time::Duration::from_millis(50)).await;
                        let id = songs.fetch_add(1, Ordering::SeqCst) + 1;
                        (StatusCode::CREATED, Json(json!({"id": id, "size": body.len()})))
                    }
                }),
                state.clone(),
            )
            .get(move |RequireConductor(_): RequireConductor| {
                let songs = songs_get.clone();
                async move { Json(json!({"count": songs.load(Ordering::SeqCst)})) }
            }),
        )
        .route(
            "/api/notices",
            idempotent(
                post(move |RequireConductor(_): RequireConductor| {
                    let notices = notices_post.clone();
                    async move {
                        let id = notices.fetch_add(1, Ordering::SeqCst) + 1;
                        (StatusCode::CREATED, Json(json!({"id": id})))
                    }
                }),
                state.clone(),
            ),
        )
        .route("/api/trash/purge", delete(|RequireConductor(_): RequireConductor| async { StatusCode::NO_CONTENT }))
        .route("/api/me", get(|AuthenticatedSession(s): AuthenticatedSession| async move { Json(json!({"email": s.email})) }))
        .route(
            "/api/upload",
            post(|RequireConductor(_): RequireConductor, body: Bytes| async move { Json(json!({"size": body.len()})) })
                .layer(upload_body_limit()),
        )
}
