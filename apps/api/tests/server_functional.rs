mod common;

use axum::body::Body;
use axum::http::{header, Method, Request, StatusCode};
use common::*;
use serde_json::json;

// ---- Group 2: single server (UC-07 backend side) ----

#[tokio::test]
async fn spa_route_returns_index_html_with_200() {
    let app = TestApp::new();
    let r = app.get("/repertorio", None).await;
    assert_eq!(r.status, StatusCode::OK);
    assert!(r.text().contains("<title>spa</title>"));
    assert!(r.header("content-type").unwrap().starts_with("text/html"));
}

#[tokio::test]
async fn root_returns_index_html() {
    let r = TestApp::new().get("/", None).await;
    assert_eq!(r.status, StatusCode::OK);
    assert!(r.text().contains("spa"));
}

#[tokio::test]
async fn unknown_api_route_returns_json_404_not_index() {
    let r = TestApp::new().get("/api/nao-existe", None).await;
    assert_eq!(r.status, StatusCode::NOT_FOUND);
    assert!(r.header("content-type").unwrap().starts_with("application/json"));
    assert_eq!(r.json()["error"], "Not found");
}

#[tokio::test]
async fn wasm_is_served_as_application_wasm() {
    let r = TestApp::new().get("/wasm/opus_encoder.wasm", None).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.header("content-type").unwrap(), "application/wasm");
}

#[tokio::test]
async fn missing_asset_and_missing_file_with_extension_return_404() {
    let app = TestApp::new();
    assert_eq!(app.get("/assets/missing.js", None).await.status, StatusCode::NOT_FOUND);
    assert_eq!(app.get("/missing.png", None).await.status, StatusCode::NOT_FOUND);
    assert_eq!(app.get("/assets/app.js", None).await.status, StatusCode::OK);
}

#[tokio::test]
async fn config_json_has_public_values_and_no_secret() {
    let app = TestApp::new();
    let r = app.get("/config.json", None).await;
    assert_eq!(r.status, StatusCode::OK);
    let body = r.json();
    assert_eq!(body["apiBaseUrl"], "");
    assert_eq!(body["defaultCoralSlug"], "ipb-jardim-alvorada");
    let text = r.text();
    for secret in [SECRET, REGENTE_PIN, CORALISTA_PIN, "mongodb://"] {
        assert!(!text.contains(secret), "config.json leaked {secret}");
    }
}

#[tokio::test]
async fn config_json_follows_the_environment() {
    let app = TestApp::with_config(config_with(&[("DEFAULT_CORAL_SLUG", "outro-coral"), ("API_BASE_URL", "https://api.example")]));
    let body = app.get("/config.json", None).await.json();
    assert_eq!(body["defaultCoralSlug"], "outro-coral");
    assert_eq!(body["apiBaseUrl"], "https://api.example");
}

// ---- Group 3: security layer (UC-12) ----

#[tokio::test]
async fn security_headers_are_present_on_spa_and_api() {
    let app = TestApp::new();
    for path in ["/", "/api/health", "/api/nao-existe", "/wasm/opus_encoder.wasm"] {
        let r = app.get(path, None).await;
        assert_eq!(r.header("x-content-type-options").as_deref(), Some("nosniff"), "{path}");
        assert_eq!(r.header("x-frame-options").as_deref(), Some("DENY"), "{path}");
        assert_eq!(r.header("referrer-policy").as_deref(), Some("strict-origin-when-cross-origin"), "{path}");
        let csp = r.header("content-security-policy").unwrap();
        assert!(csp.contains("'wasm-unsafe-eval'"), "{path}");
        assert!(csp.contains("default-src 'self'"));
    }
}

#[tokio::test]
async fn hsts_only_with_https_app_url() {
    let http = TestApp::new();
    assert!(http.get("/", None).await.header("strict-transport-security").is_none());
    let https = TestApp::with_config(config_with(&[("APP_URL", "https://coral.example")]));
    assert!(https.get("/", None).await.header("strict-transport-security").unwrap().starts_with("max-age="));
}

#[tokio::test]
async fn origin_guard_blocks_unknown_origin_and_runs_no_handler() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let r = app
        .write(Method::POST, "/api/songs", Some(&cookie), json!({"t": 1}), &[("origin", "https://evil.example")])
        .await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
    assert_eq!(app.songs.load(std::sync::atomic::Ordering::SeqCst), 0);
}

#[tokio::test]
async fn origin_guard_accepts_app_url_even_with_trailing_slash() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let r = app
        .write(Method::POST, "/api/songs", Some(&cookie), json!({}), &[("origin", "http://localhost:3001/")])
        .await;
    assert_eq!(r.status, StatusCode::CREATED);
}

#[tokio::test]
async fn origin_guard_uses_referer_when_origin_is_absent() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let request = |referer: &str| {
        Request::builder()
            .method(Method::POST)
            .uri("/api/songs")
            .header(header::COOKIE, cookie.clone())
            .header(header::REFERER, referer.to_string())
            .body(Body::from("{}"))
            .unwrap()
    };
    assert_eq!(app.send(request("http://localhost:3001/gerenciar?x=1")).await.status, StatusCode::CREATED);
    assert_eq!(app.send(request("https://evil.example/page")).await.status, StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn origin_guard_rejects_state_change_without_origin_and_referer() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let request = Request::builder()
        .method(Method::POST)
        .uri("/api/songs")
        .header(header::COOKIE, cookie)
        .body(Body::from("{}"))
        .unwrap();
    assert_eq!(app.send(request).await.status, StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn origin_guard_accepts_allowlisted_origin() {
    let app = TestApp::with_config(config_with(&[("CORS_ALLOWED_ORIGINS", "https://app.example")]));
    let cookie = app.login_conductor("web").await;
    let r = app
        .write(Method::POST, "/api/songs", Some(&cookie), json!({}), &[("origin", "https://app.example")])
        .await;
    assert_eq!(r.status, StatusCode::CREATED);
}

#[tokio::test]
async fn origin_guard_does_not_block_get() {
    let r = TestApp::new().get("/api/health", None).await;
    assert_eq!(r.status, StatusCode::OK);
}

#[tokio::test]
async fn cors_is_off_when_allowlist_is_empty() {
    let app = TestApp::new();
    let request = Request::builder()
        .method(Method::GET)
        .uri("/api/auth/session")
        .header(header::ORIGIN, "https://outro.example")
        .body(Body::empty())
        .unwrap();
    let r = app.send(request).await;
    assert!(r.header("access-control-allow-origin").is_none());
    assert!(r.header("access-control-allow-credentials").is_none());
}

#[tokio::test]
async fn cors_allows_exact_listed_origin_with_credentials() {
    let app = TestApp::with_config(config_with(&[("CORS_ALLOWED_ORIGINS", "https://app.example")]));
    let request = |origin: &str| {
        Request::builder()
            .method(Method::GET)
            .uri("/api/auth/session")
            .header(header::ORIGIN, origin.to_string())
            .body(Body::empty())
            .unwrap()
    };
    let r = app.send(request("https://app.example")).await;
    assert_eq!(r.header("access-control-allow-origin").as_deref(), Some("https://app.example"));
    assert_eq!(r.header("access-control-allow-credentials").as_deref(), Some("true"));
    let r = app.send(request("https://other.example")).await;
    assert!(r.header("access-control-allow-origin").is_none());
}

#[tokio::test]
async fn cors_never_answers_wildcard() {
    let app = TestApp::with_config(config_with(&[("CORS_ALLOWED_ORIGINS", "https://app.example")]));
    let r = app.get("/api/health", None).await;
    assert_ne!(r.header("access-control-allow-origin").as_deref(), Some("*"));
}

#[tokio::test]
async fn json_body_over_the_limit_returns_413() {
    let app = TestApp::new();
    let big = "x".repeat(2 * 1024 * 1024);
    let r = app.login_raw(&big, "p", "web", DEVICE_A, None).await;
    assert_eq!(r.status, StatusCode::PAYLOAD_TOO_LARGE);
}

#[tokio::test]
async fn upload_over_10mb_returns_413_and_under_limit_passes() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let upload = |size: usize| {
        Request::builder()
            .method(Method::POST)
            .uri("/api/upload")
            .header(header::ORIGIN, APP_URL)
            .header(header::COOKIE, cookie.clone())
            .body(Body::from(vec![0u8; size]))
            .unwrap()
    };
    assert_eq!(app.send(upload(11 * 1024 * 1024)).await.status, StatusCode::PAYLOAD_TOO_LARGE);
    let ok = app.send(upload(9 * 1024 * 1024)).await;
    assert_eq!(ok.status, StatusCode::OK);
    assert_eq!(ok.json()["size"], 9 * 1024 * 1024);
}

#[tokio::test]
async fn database_failure_returns_generic_500_without_driver_text() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    app.sessions.set_failing(true);
    let r = app.get("/api/songs", Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::INTERNAL_SERVER_ERROR);
    let text = r.text();
    assert_eq!(r.json()["error"], "Internal server error");
    assert!(!text.contains("secret-host") && !text.contains("27017") && !text.contains("connection refused"));
}
