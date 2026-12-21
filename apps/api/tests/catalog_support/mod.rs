//! Test app wired with the real catalog routes. Needs `mod common;` in the test crate.

#![allow(dead_code)]

use std::sync::Arc;

use api::application::catalog::storage_service::StorageLimits;
use api::application::clock::FakeClock;
use api::config::Config;
use api::di::data::{DataPorts, DataServices};
use api::di::{AppState, Ports};
use api::infrastructure::memory::{InMemoryIdempotencyStore, InMemoryRateLimitStore, InMemorySessionRepository};
use api::infrastructure::memory_catalog::{
    InMemoryChoirRepository, InMemoryFileStore, InMemoryNoticeRepository, InMemoryPresentationRepository,
    InMemorySongRepository,
};
use api::infrastructure::memory_members::InMemoryMemberRepository;
use api::presentation::catalog_routes::catalog_routes;
use api::presentation::router::build_router_with;
use axum::body::Body;
use axum::http::{header, Method, Request, StatusCode};
use axum::Router;
use serde_json::{json, Value};
use tower::util::ServiceExt;

use crate::common::{config_with, start_time, Response, APP_URL, CORALISTA_EMAIL, CORALISTA_PIN, DEVICE_A, REGENTE_EMAIL, REGENTE_PIN};

/// In-memory fakes behind the catalog ports.
pub struct Fakes {
    pub choirs: Arc<InMemoryChoirRepository>,
    pub notices: Arc<InMemoryNoticeRepository>,
    pub presentations: Arc<InMemoryPresentationRepository>,
    pub songs: Arc<InMemorySongRepository>,
    pub members: Arc<InMemoryMemberRepository>,
    pub files: Arc<InMemoryFileStore>,
}

impl Fakes {
    pub fn new() -> Self {
        Self {
            choirs: Arc::new(InMemoryChoirRepository::default()),
            notices: Arc::new(InMemoryNoticeRepository::default()),
            presentations: Arc::new(InMemoryPresentationRepository::default()),
            songs: Arc::new(InMemorySongRepository::default()),
            members: Arc::new(InMemoryMemberRepository::default()),
            files: Arc::new(InMemoryFileStore::default()),
        }
    }

    pub fn ports(&self, clock: &FakeClock, limits: StorageLimits) -> DataPorts {
        DataPorts {
            choirs: self.choirs.clone(),
            notices: self.notices.clone(),
            presentations: self.presentations.clone(),
            songs: self.songs.clone(),
            members: self.members.clone(),
            files: self.files.clone(),
            clock: Arc::new(clock.clone()),
            limits,
        }
    }
}

pub struct CatalogApp {
    pub router: Router,
    pub clock: FakeClock,
    pub fakes: Fakes,
    pub state: AppState,
    _static_dir: tempfile::TempDir,
}

impl CatalogApp {
    pub fn new() -> Self {
        Self::with_limits(StorageLimits::default())
    }

    pub fn with_limits(limits: StorageLimits) -> Self {
        let clock = FakeClock::new(start_time());
        let fakes = Fakes::new();
        let data = fakes.ports(&clock, limits);
        Self::build(config_with(&[]), clock, fakes, data)
    }

    /// Wires the app on the given catalog ports (in memory or MongoDB).
    pub fn build(config: Config, clock: FakeClock, fakes: Fakes, data: DataPorts) -> Self {
        let static_dir = tempfile::tempdir().unwrap();
        std::fs::write(static_dir.path().join("index.html"), "<!doctype html><title>spa</title>").unwrap();
        let mut config = config;
        config.static_dir = static_dir.path().to_path_buf();

        let ports = Ports {
            sessions: Arc::new(InMemorySessionRepository::default()),
            rate_limits: Arc::new(InMemoryRateLimitStore::default()),
            idempotency: Arc::new(InMemoryIdempotencyStore::default()),
            clock: Arc::new(clock.clone()),
        };
        let regente_email = config.regente_email.clone();
        let state = AppState::new(config, ports);
        let catalog = catalog_routes(&state, DataServices::new(data, regente_email));
        let router = build_router_with(state.clone(), Router::new().merge(catalog));
        Self { router, clock, fakes, state, _static_dir: static_dir }
    }

    pub async fn send(&self, request: Request<Body>) -> Response {
        let response = self.router.clone().oneshot(request).await.unwrap();
        let (parts, body) = response.into_parts();
        let body = axum::body::to_bytes(body, usize::MAX).await.unwrap();
        Response { status: parts.status, headers: parts.headers, body }
    }

    async fn login(&self, email: &str, pin: &str) -> String {
        let body = json!({"email": email, "pin": pin, "client_mode": "web", "device_id": DEVICE_A});
        let request = Request::builder()
            .method(Method::POST)
            .uri("/api/auth/login")
            .header(header::ORIGIN, APP_URL)
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(body.to_string()))
            .unwrap();
        let response = self.send(request).await;
        assert_eq!(response.status, StatusCode::OK, "login failed: {}", response.text());
        format!("coral_session={}", response.cookie_value("coral_session").expect("session cookie"))
    }

    /// Cookie of the conductor in conductor mode.
    pub async fn conductor(&self) -> String {
        self.login(REGENTE_EMAIL, REGENTE_PIN).await
    }

    /// Cookie of a chorister account.
    pub async fn chorister(&self) -> String {
        self.login(CORALISTA_EMAIL, CORALISTA_PIN).await
    }

    /// Cookie of the conductor account switched to chorister mode.
    pub async fn conductor_in_chorister_mode(&self) -> String {
        let cookie = self.conductor().await;
        let response = self.request(Method::POST, "/api/auth/mode", Some(&cookie), Some(json!({"mode": "chorister"})), &[]).await;
        assert_eq!(response.status, StatusCode::OK, "{}", response.text());
        cookie
    }

    /// Any method, with a valid `Origin`. `body` is sent as JSON.
    pub async fn request(
        &self,
        method: Method,
        path: &str,
        cookie: Option<&str>,
        body: Option<Value>,
        extra: &[(&str, &str)],
    ) -> Response {
        let mut builder = Request::builder().method(method).uri(path).header(header::ORIGIN, APP_URL);
        if let Some(cookie) = cookie {
            builder = builder.header(header::COOKIE, cookie);
        }
        for (name, value) in extra {
            builder = builder.header(*name, *value);
        }
        let body = match body {
            Some(value) => {
                builder = builder.header(header::CONTENT_TYPE, "application/json");
                Body::from(value.to_string())
            }
            None => Body::empty(),
        };
        self.send(builder.body(body).unwrap()).await
    }

    pub async fn get(&self, path: &str, cookie: Option<&str>) -> Response {
        self.request(Method::GET, path, cookie, None, &[]).await
    }

    pub async fn post(&self, path: &str, cookie: Option<&str>, body: Value) -> Response {
        self.request(Method::POST, path, cookie, Some(body), &[]).await
    }

    pub async fn patch(&self, path: &str, cookie: Option<&str>, body: Value) -> Response {
        self.request(Method::PATCH, path, cookie, Some(body), &[]).await
    }

    pub async fn delete(&self, path: &str, cookie: Option<&str>) -> Response {
        self.request(Method::DELETE, path, cookie, None, &[]).await
    }

    /// Raw body (invalid JSON, empty body).
    pub async fn raw(&self, method: Method, path: &str, cookie: Option<&str>, body: &str) -> Response {
        let mut builder = Request::builder()
            .method(method)
            .uri(path)
            .header(header::ORIGIN, APP_URL)
            .header(header::CONTENT_TYPE, "application/json");
        if let Some(cookie) = cookie {
            builder = builder.header(header::COOKIE, cookie);
        }
        self.send(builder.body(Body::from(body.to_string())).unwrap()).await
    }
}
