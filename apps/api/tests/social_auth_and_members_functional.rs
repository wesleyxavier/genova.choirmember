//! Functional tests for `GET /config.json` (`socialAuth`), `POST /api/auth/social`,
//! `/api/members` CRUD + RBAC + `LAST_CONDUCTOR`, and `POST /api/cron/heartbeat`
//! keepalive status response.

mod common;

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use api::application::catalog::ports::MemberRepository;
use api::application::catalog::storage_service::StorageLimits;
use api::application::clock::FakeClock;
use api::application::error::RepoResult;
use api::application::maintenance_service::{CronRunRepository, MaintenanceService};
use api::application::ports::{SocialAuthKeepalive, SocialAuthVerifier, SocialIdentity, SocialVerifyError};
use api::application::social_auth_service::SocialAuthService;
use api::di::data::{DataPorts, DataServices};
use api::di::{AppState, Ports};
use api::domain::catalog::DEFAULT_CHOIR_ID;
use api::domain::member::Member;
use api::domain::session::Role;
use api::infrastructure::memory::{
    InMemoryIdempotencyStore, InMemoryRateLimitStore, InMemorySessionRepository,
};
use api::infrastructure::memory_catalog::{
    InMemoryChoirRepository, InMemoryFileStore as InMemoryCatalogFiles, InMemoryNoticeRepository,
    InMemoryPresentationRepository, InMemorySongRepository,
};
use api::infrastructure::memory_files::{InMemoryFileStore, InMemorySongFileCatalog};
use api::infrastructure::memory_members::InMemoryMemberRepository;
use api::presentation::catalog_routes::catalog_routes;
use api::presentation::handlers::cron::{self, CronModule};
use api::presentation::router::build_router_with;
use async_trait::async_trait;
use axum::body::Body;
use axum::http::{header, Method, Request, StatusCode};
use axum::Router;
use common::*;
use serde_json::{json, Value};
use time::Duration;
use tower::util::ServiceExt;

struct FakeVerifier(Mutex<Result<SocialIdentity, SocialVerifyError>>);

impl FakeVerifier {
    fn new(result: Result<SocialIdentity, SocialVerifyError>) -> Self {
        Self(Mutex::new(result))
    }
    fn set(&self, result: Result<SocialIdentity, SocialVerifyError>) {
        *self.0.lock().unwrap() = result;
    }
}

#[async_trait]
impl SocialAuthVerifier for FakeVerifier {
    async fn verify_jwt(&self, _jwt: &str) -> Result<SocialIdentity, SocialVerifyError> {
        self.0.lock().unwrap().clone()
    }
}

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

struct FakeKeepalive(Mutex<Result<(), String>>);

#[async_trait]
impl SocialAuthKeepalive for FakeKeepalive {
    async fn ping(&self) -> Result<(), String> {
        self.0.lock().unwrap().clone()
    }
}

struct SocialApp {
    router: Router,
    clock: FakeClock,
    members: Arc<InMemoryMemberRepository>,
    verifier: Arc<FakeVerifier>,
    _static_dir: tempfile::TempDir,
}

impl SocialApp {
    fn new(
        extra_env: &[(&str, &str)],
        wire_social: bool,
        keepalive: Option<Arc<dyn SocialAuthKeepalive>>,
    ) -> Self {
        let mut config = config_with(extra_env);
        let static_dir = tempfile::tempdir().unwrap();
        std::fs::write(static_dir.path().join("index.html"), "spa").unwrap();
        config.static_dir = static_dir.path().to_path_buf();

        let clock = FakeClock::new(start_time());
        let sessions = Arc::new(InMemorySessionRepository::default());
        let members = Arc::new(InMemoryMemberRepository::default());
        let verifier = Arc::new(FakeVerifier::new(Err(SocialVerifyError::InvalidJwt)));

        let ports = Ports {
            sessions: sessions.clone(),
            rate_limits: Arc::new(InMemoryRateLimitStore::default()),
            idempotency: Arc::new(InMemoryIdempotencyStore::default()),
            clock: Arc::new(clock.clone()),
        };
        let mut state = AppState::new(config.clone(), ports);
        if wire_social {
            let social_service = Arc::new(SocialAuthService::new(
                verifier.clone(),
                members.clone(),
                state.sessions.clone(),
                Arc::new(clock.clone()),
                DEFAULT_CHOIR_ID.into(),
                config.regente_email.clone(),
            ));
            state = state.with_social_auth(Some(social_service));
        }

        let songs = Arc::new(InMemorySongRepository::default());
        let data = DataPorts {
            choirs: Arc::new(InMemoryChoirRepository::default()),
            notices: Arc::new(InMemoryNoticeRepository::default()),
            presentations: Arc::new(InMemoryPresentationRepository::default()),
            songs: songs.clone(),
            members: members.clone(),
            files: Arc::new(InMemoryCatalogFiles::default()),
            clock: Arc::new(clock.clone()),
            limits: StorageLimits::default(),
        };
        let cron_service = Arc::new(
            MaintenanceService::new(
                Arc::new(InMemoryCronRuns::default()),
                sessions,
                songs,
                Arc::new(InMemorySongFileCatalog::default()),
                Arc::new(InMemoryFileStore::default()),
                Arc::new(clock.clone()),
            )
            .with_keepalive(keepalive),
        );

        let extra = Router::new()
            .merge(catalog_routes(&state, DataServices::new(data, config.regente_email.clone())))
            .merge(cron::routes(CronModule { service: cron_service }));
        let router = build_router_with(state, extra);
        Self { router, clock, members, verifier, _static_dir: static_dir }
    }

    async fn send(&self, req: Request<Body>) -> Response {
        let res = self.router.clone().oneshot(req).await.unwrap();
        let (parts, body) = res.into_parts();
        let body = axum::body::to_bytes(body, usize::MAX).await.unwrap();
        Response { status: parts.status, headers: parts.headers, body }
    }

    async fn req(&self, method: Method, path: &str, cookie: Option<&str>, body: Option<Value>, origin: Option<&str>) -> Response {
        let mut b = Request::builder().method(method).uri(path);
        if let Some(o) = origin {
            b = b.header(header::ORIGIN, o);
        }
        if let Some(c) = cookie {
            b = b.header(header::COOKIE, c);
        }
        let body = match body {
            Some(v) => {
                b = b.header(header::CONTENT_TYPE, "application/json");
                Body::from(v.to_string())
            }
            None => Body::empty(),
        };
        self.send(b.body(body).unwrap()).await
    }

    async fn login_pin(&self, email: &str, pin: &str) -> String {
        let res = self
            .req(
                Method::POST,
                "/api/auth/login",
                None,
                Some(json!({ "email": email, "pin": pin, "client_mode": "web", "device_id": DEVICE_A })),
                Some(APP_URL),
            )
            .await;
        assert_eq!(res.status, StatusCode::OK);
        format!("coral_session={}", res.cookie_value("coral_session").unwrap())
    }
}

#[tokio::test]
async fn config_json_exposes_social_auth_without_secrets() {
    let disabled = SocialApp::new(&[], false, None);
    let r1 = disabled.req(Method::GET, "/config.json", None, None, None).await;
    assert_eq!(r1.status, StatusCode::OK);
    assert_eq!(
        r1.json()["socialAuth"],
        json!({ "enabled": false, "endpoint": null, "projectId": null })
    );

    let enabled = SocialApp::new(
        &[
            ("APPWRITE_ENDPOINT", "https://cloud.appwrite.io/v1/"),
            ("APPWRITE_PROJECT_ID", "proj-abc"),
            ("APPWRITE_KEEPALIVE_API_KEY", "secret-never-exposed"),
        ],
        true,
        None,
    );
    let r2 = enabled.req(Method::GET, "/config.json", None, None, None).await;
    assert_eq!(r2.status, StatusCode::OK);
    assert_eq!(
        r2.json()["socialAuth"],
        json!({
            "enabled": true,
            "endpoint": "https://cloud.appwrite.io/v1",
            "projectId": "proj-abc"
        })
    );
    assert!(!r2.text().contains("secret-never-exposed"));
}

#[tokio::test]
async fn social_login_returns_503_when_unconfigured_and_validates_body_and_origin() {
    let unconfigured = SocialApp::new(&[], false, None);
    let r503 = unconfigured
        .req(
            Method::POST,
            "/api/auth/social",
            None,
            Some(json!({ "jwt": "abc", "client_mode": "web", "device_id": DEVICE_A })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(r503.status, StatusCode::SERVICE_UNAVAILABLE);

    let app = SocialApp::new(
        &[
            ("APPWRITE_ENDPOINT", "https://cloud.appwrite.io/v1"),
            ("APPWRITE_PROJECT_ID", "proj-abc"),
        ],
        true,
        None,
    );

    // Missing Origin blocked by origin_guard
    let forbidden = app
        .req(
            Method::POST,
            "/api/auth/social",
            None,
            Some(json!({ "jwt": "abc", "client_mode": "web", "device_id": DEVICE_A })),
            None,
        )
        .await;
    assert_eq!(forbidden.status, StatusCode::FORBIDDEN);

    // Unknown field, empty jwt, bad client_mode, bad device_id -> 400
    for bad in [
        json!({ "jwt": "", "client_mode": "web", "device_id": DEVICE_A }),
        json!({ "jwt": "abc", "client_mode": "mobile", "device_id": DEVICE_A }),
        json!({ "jwt": "abc", "client_mode": "web", "device_id": "not-uuid" }),
        json!({ "jwt": "abc", "client_mode": "web", "device_id": DEVICE_A, "extra": 1 }),
    ] {
        let r = app
            .req(Method::POST, "/api/auth/social", None, Some(bad), Some(APP_URL))
            .await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST);
    }
}

#[tokio::test]
async fn social_login_handles_allowlist_bootstrap_and_error_mappings() {
    let app = SocialApp::new(
        &[
            ("APPWRITE_ENDPOINT", "https://cloud.appwrite.io/v1"),
            ("APPWRITE_PROJECT_ID", "proj-abc"),
        ],
        true,
        None,
    );
    app.members
        .create(&Member {
            id: "m-1".into(),
            choir_id: DEFAULT_CHOIR_ID.into(),
            email: "maria@gmail.com".into(),
            role: Role::Chorister,
            display_name: None,
            created_at: "2026-12-20T00:00:00.000Z".into(),
            updated_at: "2026-12-20T00:00:00.000Z".into(),
        })
        .await
        .unwrap();

    // 1. Authorized chorister
    app.verifier.set(Ok(SocialIdentity {
        email: "Maria@Gmail.com".into(),
        email_verified: true,
        display_name: Some("Maria".into()),
    }));
    let ok = app
        .req(
            Method::POST,
            "/api/auth/social",
            None,
            Some(json!({ "jwt": "valid", "client_mode": "web", "device_id": DEVICE_A })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(ok.status, StatusCode::OK);
    assert_eq!(ok.json()["authenticated"], true);
    assert_eq!(ok.json()["role"], "chorister");
    assert!(ok.cookie_value("coral_session").is_some());

    // 2. Bootstrap REGENTE_EMAIL without DB row
    app.verifier.set(Ok(SocialIdentity {
        email: REGENTE_EMAIL.to_uppercase(),
        email_verified: true,
        display_name: Some("Regente".into()),
    }));
    let boot = app
        .req(
            Method::POST,
            "/api/auth/social",
            None,
            Some(json!({ "jwt": "valid", "client_mode": "web", "device_id": DEVICE_B })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(boot.status, StatusCode::OK);
    assert_eq!(boot.json()["role"], "conductor");
    assert_eq!(boot.json()["mode"], "conductor");

    // 3. Uninvited email -> 403 MEMBER_NOT_ALLOWED
    app.verifier.set(Ok(SocialIdentity {
        email: "Visitante@Gmail.com".into(),
        email_verified: true,
        display_name: None,
    }));
    let not_allowed = app
        .req(
            Method::POST,
            "/api/auth/social",
            None,
            Some(json!({ "jwt": "valid", "client_mode": "web", "device_id": DEVICE_A })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(not_allowed.status, StatusCode::FORBIDDEN);
    assert_eq!(not_allowed.json()["code"], "MEMBER_NOT_ALLOWED");
    assert_eq!(not_allowed.json()["email"], "visitante@gmail.com");
    assert!(not_allowed.cookie_value("coral_session").is_none());

    // 4. Unverified email -> 403 EMAIL_NOT_VERIFIED
    app.verifier.set(Ok(SocialIdentity {
        email: REGENTE_EMAIL.into(),
        email_verified: false,
        display_name: None,
    }));
    let unverified = app
        .req(
            Method::POST,
            "/api/auth/social",
            None,
            Some(json!({ "jwt": "valid", "client_mode": "web", "device_id": DEVICE_A })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(unverified.status, StatusCode::FORBIDDEN);
    assert_eq!(unverified.json()["code"], "EMAIL_NOT_VERIFIED");

    // 5. Invalid JWT -> 401
    app.verifier.set(Err(SocialVerifyError::InvalidJwt));
    let invalid = app
        .req(
            Method::POST,
            "/api/auth/social",
            None,
            Some(json!({ "jwt": "bad", "client_mode": "web", "device_id": DEVICE_A })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(invalid.status, StatusCode::UNAUTHORIZED);

    // 6. Provider unavailable -> 502
    app.verifier.set(Err(SocialVerifyError::ProviderUnavailable));
    let unavailable = app
        .req(
            Method::POST,
            "/api/auth/social",
            None,
            Some(json!({ "jwt": "any", "client_mode": "web", "device_id": DEVICE_A })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(unavailable.status, StatusCode::BAD_GATEWAY);
}

#[tokio::test]
async fn members_api_enforces_rbac_uniqueness_and_last_conductor() {
    let app = SocialApp::new(&[], false, None);
    let conductor = app.login_pin(REGENTE_EMAIL, REGENTE_PIN).await;
    let chorister = app.login_pin(CORALISTA_EMAIL, CORALISTA_PIN).await;

    // 401 without session
    assert_eq!(
        app.req(Method::GET, "/api/members", None, None, None).await.status,
        StatusCode::UNAUTHORIZED
    );
    // 403 for chorister
    assert_eq!(
        app.req(Method::GET, "/api/members", Some(&chorister), None, None).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        app.req(
            Method::POST,
            "/api/members",
            Some(&chorister),
            Some(json!({ "email": "x@y.com", "role": "chorister" })),
            Some(APP_URL),
        )
        .await
        .status,
        StatusCode::FORBIDDEN
    );

    // List includes bootstrap conductor
    let list0 = app.req(Method::GET, "/api/members", Some(&conductor), None, None).await;
    assert_eq!(list0.status, StatusCode::OK);
    let items0 = list0.json()["members"].as_array().unwrap().clone();
    assert_eq!(items0.len(), 1);
    assert_eq!(items0[0]["isBootstrap"], true);
    assert_eq!(items0[0]["email"], REGENTE_EMAIL);

    // Protect bootstrap row
    let del_boot = app
        .req(Method::DELETE, "/api/members/bootstrap", Some(&conductor), None, Some(APP_URL))
        .await;
    assert_eq!(del_boot.status, StatusCode::CONFLICT);
    assert_eq!(del_boot.json()["code"], "LAST_CONDUCTOR");

    // Create normalized chorister
    let created = app
        .req(
            Method::POST,
            "/api/members",
            Some(&conductor),
            Some(json!({ "email": "  Joao@Gmail.COM ", "role": "chorister" })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(created.status, StatusCode::CREATED);
    assert_eq!(created.json()["email"], "joao@gmail.com");
    let joao_id = created.json()["id"].as_str().unwrap().to_string();

    // Duplicate -> 409 EMAIL_EXISTS
    let dup = app
        .req(
            Method::POST,
            "/api/members",
            Some(&conductor),
            Some(json!({ "email": "joao@gmail.com", "role": "conductor" })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(dup.status, StatusCode::CONFLICT);
    assert_eq!(dup.json()["code"], "EMAIL_EXISTS");

    // Invalid email/role -> 400
    assert_eq!(
        app.req(
            Method::POST,
            "/api/members",
            Some(&conductor),
            Some(json!({ "email": "bad", "role": "admin" })),
            Some(APP_URL),
        )
        .await
        .status,
        StatusCode::BAD_REQUEST
    );

    // Promote and demote back (allowed because bootstrap conductor exists)
    let promoted = app
        .req(
            Method::PATCH,
            &format!("/api/members/{joao_id}"),
            Some(&conductor),
            Some(json!({ "role": "conductor" })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(promoted.status, StatusCode::OK);
    assert_eq!(promoted.json()["role"], "conductor");

    let demoted = app
        .req(
            Method::PATCH,
            &format!("/api/members/{joao_id}"),
            Some(&conductor),
            Some(json!({ "role": "chorister" })),
            Some(APP_URL),
        )
        .await;
    assert_eq!(demoted.status, StatusCode::OK);
    assert_eq!(demoted.json()["role"], "chorister");

    // Delete -> 204
    let deleted = app
        .req(
            Method::DELETE,
            &format!("/api/members/{joao_id}"),
            Some(&conductor),
            None,
            Some(APP_URL),
        )
        .await;
    assert_eq!(deleted.status, StatusCode::NO_CONTENT);
}

#[tokio::test]
async fn heartbeat_reports_appwrite_ping_status_ok_skipped_and_error() {
    let secret = "cron-secret-123";
    let ok_app = SocialApp::new(
        &[("CRON_SECRET", secret)],
        false,
        Some(Arc::new(FakeKeepalive(Mutex::new(Ok(()))))),
    );
    let req = |path: &str| {
        Request::builder()
            .method(Method::POST)
            .uri(path)
            .header(header::AUTHORIZATION, format!("Bearer {secret}"))
            .body(Body::empty())
            .unwrap()
    };

    let r1 = ok_app.send(req("/api/cron/heartbeat")).await;
    assert_eq!(r1.status, StatusCode::OK);
    assert_eq!(r1.json()["appwritePing"]["status"], "ok");

    let r2 = ok_app.send(req("/api/cron/heartbeat")).await;
    assert_eq!(r2.status, StatusCode::OK);
    assert_eq!(r2.json()["appwritePing"]["status"], "skipped");

    ok_app.clock.advance(Duration::hours(96));
    let r3 = ok_app.send(req("/api/cron/heartbeat")).await;
    assert_eq!(r3.status, StatusCode::OK);
    assert_eq!(r3.json()["appwritePing"]["status"], "ok");

    let err_app = SocialApp::new(
        &[("CRON_SECRET", secret)],
        false,
        Some(Arc::new(FakeKeepalive(Mutex::new(Err("status 500".into()))))),
    );
    let re = err_app.send(req("/api/cron/heartbeat")).await;
    assert_eq!(re.status, StatusCode::OK);
    assert_eq!(re.json()["appwritePing"]["status"], "error");
}
