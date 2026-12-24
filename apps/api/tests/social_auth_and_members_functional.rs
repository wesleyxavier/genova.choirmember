//! Functional tests for `GET /config.json` (`socialAuth`), `GET /api/auth/google/start`,
//! `GET /api/auth/google/callback`, `/api/members` CRUD + RBAC + `LAST_CONDUCTOR`,
//! and `POST /api/cron/heartbeat` response without Appwrite keepalive.

mod common;

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use api::application::catalog::ports::MemberRepository;
use api::application::catalog::storage_service::StorageLimits;
use api::application::clock::{Clock, FakeClock};
use api::application::error::RepoResult;
use api::application::maintenance_service::{CronRunRepository, MaintenanceService};
use api::application::ports::{GoogleOAuthProvider, SocialIdentity, SocialVerifyError};
use api::application::social_auth_service::SocialAuthService;
use api::di::data::{DataPorts, DataServices};
use api::di::{AppState, Ports};
use api::domain::catalog::DEFAULT_CHOIR_ID;
use api::domain::member::Member;
use api::domain::session::Role;
use api::infrastructure::google_oauth::{
    open_oauth_state, percent_encode, seal_oauth_state, OAuthStatePayload, OAUTH_STATE_COOKIE,
};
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

struct FakeGoogleOAuth {
    result: Mutex<Result<SocialIdentity, SocialVerifyError>>,
}

impl FakeGoogleOAuth {
    fn new(result: Result<SocialIdentity, SocialVerifyError>) -> Self {
        Self { result: Mutex::new(result) }
    }
    fn set(&self, result: Result<SocialIdentity, SocialVerifyError>) {
        *self.result.lock().unwrap() = result;
    }
}

#[async_trait]
impl GoogleOAuthProvider for FakeGoogleOAuth {
    fn authorization_url(&self, redirect_uri: &str, state: &str, code_challenge: &str) -> String {
        format!(
            "https://accounts.google.com/o/oauth2/v2/auth?client_id=test-cid&redirect_uri={}&response_type=code&scope=openid%20email%20profile&state={}&code_challenge={}&code_challenge_method=S256&prompt=select_account",
            percent_encode(redirect_uri),
            percent_encode(state),
            percent_encode(code_challenge),
        )
    }

    async fn exchange_code(
        &self,
        _code: &str,
        _code_verifier: &str,
        _redirect_uri: &str,
    ) -> Result<SocialIdentity, SocialVerifyError> {
        self.result.lock().unwrap().clone()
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

struct SocialApp {
    router: Router,
    clock: FakeClock,
    members: Arc<InMemoryMemberRepository>,
    oauth: Arc<FakeGoogleOAuth>,
    _static_dir: tempfile::TempDir,
}

impl SocialApp {
    fn new(extra_env: &[(&str, &str)], wire_social: bool) -> Self {
        let mut config = config_with(extra_env);
        let static_dir = tempfile::tempdir().unwrap();
        std::fs::write(static_dir.path().join("index.html"), "spa").unwrap();
        config.static_dir = static_dir.path().to_path_buf();

        let clock = FakeClock::new(start_time());
        let sessions = Arc::new(InMemorySessionRepository::default());
        let members = Arc::new(InMemoryMemberRepository::default());
        let oauth = Arc::new(FakeGoogleOAuth::new(Err(SocialVerifyError::InvalidCode)));

        let ports = Ports {
            sessions: sessions.clone(),
            rate_limits: Arc::new(InMemoryRateLimitStore::default()),
            idempotency: Arc::new(InMemoryIdempotencyStore::default()),
            clock: Arc::new(clock.clone()),
        };
        let mut state = AppState::new(config.clone(), ports);
        if wire_social {
            let social_service = Arc::new(SocialAuthService::new(
                oauth.clone(),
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
        let cron_service = Arc::new(MaintenanceService::new(
            Arc::new(InMemoryCronRuns::default()),
            sessions,
            songs,
            Arc::new(InMemorySongFileCatalog::default()),
            Arc::new(InMemoryFileStore::default()),
            Arc::new(clock.clone()),
        ));

        let extra = Router::new()
            .merge(catalog_routes(&state, DataServices::new(data, config.regente_email.clone())))
            .merge(cron::routes(CronModule { service: cron_service }));
        let router = build_router_with(state, extra);
        Self { router, clock, members, oauth, _static_dir: static_dir }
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

    async fn start_oauth(&self, next: Option<&str>) -> (String, String) {
        let uri = match next {
            Some(n) => format!(
                "/api/auth/google/start?client_mode=web&device_id={DEVICE_A}&next={}",
                percent_encode(n)
            ),
            None => format!("/api/auth/google/start?client_mode=web&device_id={DEVICE_A}"),
        };
        let res = self.req(Method::GET, &uri, None, None, None).await;
        assert_eq!(res.status, StatusCode::FOUND);
        let location = res.headers.get(header::LOCATION).unwrap().to_str().unwrap().to_string();
        assert!(location.starts_with("https://accounts.google.com/o/oauth2/v2/auth?"));
        let cookie_val = res.cookie_value(OAUTH_STATE_COOKIE).unwrap().to_string();
        let payload = open_oauth_state(SECRET, &cookie_val, self.clock.now().unix_timestamp()).unwrap();
        (cookie_val, payload.state)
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

fn location_of(res: &Response) -> &str {
    res.headers.get(header::LOCATION).unwrap().to_str().unwrap()
}

fn set_cookies(res: &Response) -> Vec<String> {
    res.headers
        .get_all(header::SET_COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok().map(str::to_string))
        .collect()
}

#[tokio::test]
async fn config_json_exposes_google_social_auth_without_secrets() {
    let disabled = SocialApp::new(&[], false);
    let r1 = disabled.req(Method::GET, "/config.json", None, None, None).await;
    assert_eq!(r1.status, StatusCode::OK);
    assert_eq!(r1.json()["socialAuth"], json!({ "enabled": false, "provider": null }));

    let enabled = SocialApp::new(
        &[
            ("GOOGLE_CLIENT_ID", "test-client-id"),
            ("GOOGLE_CLIENT_SECRET", "secret-never-exposed"),
        ],
        true,
    );
    let r2 = enabled.req(Method::GET, "/config.json", None, None, None).await;
    assert_eq!(r2.status, StatusCode::OK);
    assert_eq!(r2.json()["socialAuth"], json!({ "enabled": true, "provider": "google" }));
    assert!(!r2.text().contains("secret-never-exposed"));
    assert!(!r2.text().contains("test-client-id"));
    assert!(r2.json()["socialAuth"].get("endpoint").is_none());
    assert!(r2.json()["socialAuth"].get("projectId").is_none());
}

#[tokio::test]
async fn google_start_validates_params_handles_unconfigured_and_sets_pkce_cookie() {
    let unconfigured = SocialApp::new(&[], false);
    let r_unconf = unconfigured
        .req(
            Method::GET,
            &format!("/api/auth/google/start?client_mode=web&device_id={DEVICE_A}"),
            None,
            None,
            None,
        )
        .await;
    assert_eq!(r_unconf.status, StatusCode::FOUND);
    assert_eq!(location_of(&r_unconf), "/entrar?socialError=providerUnavailable");

    let app = SocialApp::new(
        &[
            ("GOOGLE_CLIENT_ID", "test-cid"),
            ("GOOGLE_CLIENT_SECRET", "test-secret"),
        ],
        true,
    );

    for bad in [
        "/api/auth/google/start",
        &format!("/api/auth/google/start?client_mode=mobile&device_id={DEVICE_A}"),
        "/api/auth/google/start?client_mode=web&device_id=not-uuid",
    ] {
        let r = app.req(Method::GET, bad, None, None, None).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "path={bad}");
    }

    let res = app
        .req(
            Method::GET,
            &format!("/api/auth/google/start?client_mode=web&device_id={DEVICE_A}&next=%2Fbiblioteca"),
            None,
            None,
            None,
        )
        .await;
    assert_eq!(res.status, StatusCode::FOUND);
    let loc = location_of(&res);
    assert!(loc.contains("code_challenge="));
    assert!(loc.contains("code_challenge_method=S256"));
    assert!(loc.contains("state="));
    assert!(loc.contains("prompt=select_account"));
    assert!(loc.contains("redirect_uri="));

    let cookie_hdr = set_cookies(&res)
        .into_iter()
        .find(|c| c.starts_with(&format!("{OAUTH_STATE_COOKIE}=")))
        .unwrap();
    assert!(cookie_hdr.contains("HttpOnly"));
    assert!(cookie_hdr.contains("SameSite=Lax"));
    assert!(cookie_hdr.contains("Path=/api/auth/google/callback"));
    assert!(cookie_hdr.contains("Max-Age=600"));

    // Unsafe `next` falls back to `/`
    let (cookie_val, _) = app.start_oauth(Some("https://evil.example")).await;
    let payload = open_oauth_state(SECRET, &cookie_val, app.clock.now().unix_timestamp()).unwrap();
    assert_eq!(payload.next, "/");
    let (cookie_val2, _) = app.start_oauth(Some("//evil.example")).await;
    let payload2 = open_oauth_state(SECRET, &cookie_val2, app.clock.now().unix_timestamp()).unwrap();
    assert_eq!(payload2.next, "/");
}

#[tokio::test]
async fn google_callback_handles_allowlist_bootstrap_csrf_and_error_mappings() {
    let app = SocialApp::new(
        &[
            ("GOOGLE_CLIENT_ID", "test-cid"),
            ("GOOGLE_CLIENT_SECRET", "test-secret"),
        ],
        true,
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

    // 1. Authorized chorister redirects to `next`, sets `coral_session`, clears oauth cookie.
    app.oauth.set(Ok(SocialIdentity {
        email: "Maria@Gmail.com".into(),
        email_verified: true,
        display_name: Some("Maria".into()),
    }));
    let (cookie, state) = app.start_oauth(Some("/biblioteca")).await;
    let ok = app
        .req(
            Method::GET,
            &format!("/api/auth/google/callback?code=ok-code&state={state}"),
            Some(&format!("{OAUTH_STATE_COOKIE}={cookie}")),
            None,
            None,
        )
        .await;
    assert_eq!(ok.status, StatusCode::FOUND);
    assert_eq!(location_of(&ok), "/biblioteca");
    assert!(ok.cookie_value("coral_session").is_some());
    assert!(set_cookies(&ok)
        .iter()
        .any(|c| c.starts_with(&format!("{OAUTH_STATE_COOKIE}=")) && c.contains("Max-Age=0")));

    // 2. Bootstrap REGENTE_EMAIL without DB row
    app.oauth.set(Ok(SocialIdentity {
        email: REGENTE_EMAIL.to_uppercase(),
        email_verified: true,
        display_name: Some("Regente".into()),
    }));
    let (cookie, state) = app.start_oauth(None).await;
    let boot = app
        .req(
            Method::GET,
            &format!("/api/auth/google/callback?code=boot-code&state={state}"),
            Some(&format!("{OAUTH_STATE_COOKIE}={cookie}")),
            None,
            None,
        )
        .await;
    assert_eq!(boot.status, StatusCode::FOUND);
    assert_eq!(location_of(&boot), "/");
    let session_cookie_val = boot.cookie_value("coral_session").unwrap();
    let sess_check = app
        .req(
            Method::GET,
            "/api/auth/session",
            Some(&format!("coral_session={session_cookie_val}")),
            None,
            None,
        )
        .await;
    assert_eq!(sess_check.status, StatusCode::OK);
    assert_eq!(sess_check.json()["role"], "conductor");
    assert_eq!(sess_check.json()["mode"], "conductor");

    // 3. Google `error=access_denied`
    let (cookie, _) = app.start_oauth(None).await;
    let denied = app
        .req(
            Method::GET,
            "/api/auth/google/callback?error=access_denied",
            Some(&format!("{OAUTH_STATE_COOKIE}={cookie}")),
            None,
            None,
        )
        .await;
    assert_eq!(denied.status, StatusCode::FOUND);
    assert_eq!(location_of(&denied), "/entrar?socialError=oauth");
    assert!(denied.cookie_value("coral_session").is_none());

    // 4. CSRF state mismatch
    let (cookie, _) = app.start_oauth(None).await;
    let mismatch = app
        .req(
            Method::GET,
            "/api/auth/google/callback?code=ok-code&state=wrong-state",
            Some(&format!("{OAUTH_STATE_COOKIE}={cookie}")),
            None,
            None,
        )
        .await;
    assert_eq!(mismatch.status, StatusCode::FOUND);
    assert_eq!(location_of(&mismatch), "/entrar?socialError=invalidSession");
    assert!(mismatch.cookie_value("coral_session").is_none());

    // 5. Missing/tampered/expired cookie
    let missing_cookie = app
        .req(Method::GET, "/api/auth/google/callback?code=ok-code&state=abc", None, None, None)
        .await;
    assert_eq!(missing_cookie.status, StatusCode::FOUND);
    assert_eq!(location_of(&missing_cookie), "/entrar?socialError=invalidSession");

    let tampered = app
        .req(
            Method::GET,
            &format!("/api/auth/google/callback?code=ok-code&state=abc"),
            Some(&format!("{OAUTH_STATE_COOKIE}=tampered.sig")),
            None,
            None,
        )
        .await;
    assert_eq!(tampered.status, StatusCode::FOUND);
    assert_eq!(location_of(&tampered), "/entrar?socialError=invalidSession");

    let expired_payload = OAuthStatePayload {
        state: "exp-state".into(),
        code_verifier: "ver".into(),
        client_mode: "web".into(),
        device_id: DEVICE_A.into(),
        next: "/".into(),
        exp: app.clock.now().unix_timestamp() - 1,
    };
    let expired_cookie = seal_oauth_state(SECRET, &expired_payload);
    let expired = app
        .req(
            Method::GET,
            "/api/auth/google/callback?code=ok-code&state=exp-state",
            Some(&format!("{OAUTH_STATE_COOKIE}={expired_cookie}")),
            None,
            None,
        )
        .await;
    assert_eq!(expired.status, StatusCode::FOUND);
    assert_eq!(location_of(&expired), "/entrar?socialError=invalidSession");

    // 6. Uninvited email -> MEMBER_NOT_ALLOWED with normalized email
    app.oauth.set(Ok(SocialIdentity {
        email: "Visitante@Gmail.com".into(),
        email_verified: true,
        display_name: None,
    }));
    let (cookie, state) = app.start_oauth(None).await;
    let not_allowed = app
        .req(
            Method::GET,
            &format!("/api/auth/google/callback?code=ok-code&state={state}"),
            Some(&format!("{OAUTH_STATE_COOKIE}={cookie}")),
            None,
            None,
        )
        .await;
    assert_eq!(not_allowed.status, StatusCode::FOUND);
    assert_eq!(
        location_of(&not_allowed),
        "/entrar?socialError=MEMBER_NOT_ALLOWED&email=visitante%40gmail.com"
    );
    assert!(not_allowed.cookie_value("coral_session").is_none());

    // 7. Unverified email -> EMAIL_NOT_VERIFIED
    app.oauth.set(Ok(SocialIdentity {
        email: REGENTE_EMAIL.into(),
        email_verified: false,
        display_name: None,
    }));
    let (cookie, state) = app.start_oauth(None).await;
    let unverified = app
        .req(
            Method::GET,
            &format!("/api/auth/google/callback?code=ok-code&state={state}"),
            Some(&format!("{OAUTH_STATE_COOKIE}={cookie}")),
            None,
            None,
        )
        .await;
    assert_eq!(unverified.status, StatusCode::FOUND);
    assert_eq!(location_of(&unverified), "/entrar?socialError=EMAIL_NOT_VERIFIED");

    // 8. Invalid code -> invalidSession
    app.oauth.set(Err(SocialVerifyError::InvalidCode));
    let (cookie, state) = app.start_oauth(None).await;
    let invalid = app
        .req(
            Method::GET,
            &format!("/api/auth/google/callback?code=bad&state={state}"),
            Some(&format!("{OAUTH_STATE_COOKIE}={cookie}")),
            None,
            None,
        )
        .await;
    assert_eq!(invalid.status, StatusCode::FOUND);
    assert_eq!(location_of(&invalid), "/entrar?socialError=invalidSession");

    // 9. Provider unavailable -> providerUnavailable
    app.oauth.set(Err(SocialVerifyError::ProviderUnavailable));
    let (cookie, state) = app.start_oauth(None).await;
    let unavailable = app
        .req(
            Method::GET,
            &format!("/api/auth/google/callback?code=any&state={state}"),
            Some(&format!("{OAUTH_STATE_COOKIE}={cookie}")),
            None,
            None,
        )
        .await;
    assert_eq!(unavailable.status, StatusCode::FOUND);
    assert_eq!(location_of(&unavailable), "/entrar?socialError=providerUnavailable");
}

#[tokio::test]
async fn members_api_enforces_rbac_uniqueness_and_last_conductor() {
    let app = SocialApp::new(&[], false);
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
async fn heartbeat_returns_last_run_at_without_appwrite_ping() {
    let secret = "cron-secret-123";
    let app = SocialApp::new(&[("CRON_SECRET", secret)], false);
    let req = Request::builder()
        .method(Method::POST)
        .uri("/api/cron/heartbeat")
        .header(header::AUTHORIZATION, format!("Bearer {secret}"))
        .body(Body::empty())
        .unwrap();

    let res = app.send(req).await;
    assert_eq!(res.status, StatusCode::OK);
    assert!(res.json()["lastRunAt"].as_str().is_some());
    assert!(res.json().get("appwritePing").is_none());

    app.clock.advance(Duration::hours(1));
    let req2 = Request::builder()
        .method(Method::POST)
        .uri("/api/cron/heartbeat")
        .header(header::AUTHORIZATION, format!("Bearer {secret}"))
        .body(Body::empty())
        .unwrap();
    let res2 = app.send(req2).await;
    assert_eq!(res2.status, StatusCode::OK);
    assert!(res2.json()["lastRunAt"].as_str().is_some());
    assert!(res2.json().get("appwritePing").is_none());
}
