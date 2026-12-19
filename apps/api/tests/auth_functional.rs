mod common;

use std::sync::atomic::Ordering;

use axum::body::Body;
use axum::http::{header, Method, Request, StatusCode};
use common::*;
use serde_json::json;
use time::format_description::well_known::Rfc3339;
use time::{Duration, OffsetDateTime};

fn parse_time(value: &serde_json::Value) -> OffsetDateTime {
    OffsetDateTime::parse(value.as_str().unwrap(), &Rfc3339).unwrap()
}

// ================= UC-01: login =================

#[tokio::test]
async fn uc01_login_ok_sets_http_only_lax_cookie() {
    let app = TestApp::new();
    let r = app.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_A, None).await;
    assert_eq!(r.status, StatusCode::OK);
    let body = r.json();
    assert_eq!(body["authenticated"], true);
    assert_eq!(body["role"], "conductor");
    assert_eq!(body["mode"], "conductor");
    let cookie = r.set_cookies().into_iter().find(|c| c.starts_with("coral_session=")).unwrap();
    assert!(cookie.contains("HttpOnly") && cookie.contains("SameSite=Lax") && cookie.contains("Path=/"));
    assert!(!cookie.contains("Secure"), "http APP_URL must not set Secure");
}

#[tokio::test]
async fn uc01_cookie_is_secure_when_app_url_is_https() {
    let app = TestApp::with_config(config_with(&[("APP_URL", "https://coral.example")]));
    let request = Request::builder()
        .method(Method::POST)
        .uri("/api/auth/login")
        .header(header::ORIGIN, "https://coral.example")
        .body(Body::from(
            json!({"email": REGENTE_EMAIL, "pin": REGENTE_PIN, "client_mode": "web", "device_id": DEVICE_A}).to_string(),
        ))
        .unwrap();
    let r = app.send(request).await;
    assert_eq!(r.status, StatusCode::OK);
    assert!(r.set_cookies().iter().any(|c| c.starts_with("coral_session=") && c.contains("Secure")));
}

#[tokio::test]
async fn uc01_chorister_login_gets_chorister_role() {
    let app = TestApp::new();
    let r = app.login_raw(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A, None).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["role"], "chorister");
    assert_eq!(r.json()["mode"], "chorister");
}

#[tokio::test]
async fn uc01_wrong_pin_returns_401_without_cookie() {
    let app = TestApp::new();
    let r = app.login_raw(REGENTE_EMAIL, "000000", "web", DEVICE_A, None).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
    assert!(r.set_cookies().is_empty());
    assert_eq!(r.json()["remainingAttempts"], 4);
}

#[tokio::test]
async fn uc01_five_failures_block_the_pair_with_retry_after() {
    let app = TestApp::new();
    for i in 0..4 {
        let r = app.login_raw(REGENTE_EMAIL, "bad", "web", DEVICE_A, Some("10.0.0.1")).await;
        assert_eq!(r.status, StatusCode::UNAUTHORIZED, "attempt {i}");
    }
    let fifth = app.login_raw(REGENTE_EMAIL, "bad", "web", DEVICE_A, Some("10.0.0.1")).await;
    assert_eq!(fifth.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(fifth.json()["retryAfterSeconds"], 60);
    // even the right PIN is refused while blocked
    let blocked = app.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_A, Some("10.0.0.1")).await;
    assert_eq!(blocked.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(blocked.header("retry-after").as_deref(), Some("60"));
    assert!(blocked.json()["retryAfterSeconds"].as_i64().unwrap() >= 1);
}

#[tokio::test]
async fn uc01_other_ip_with_same_email_is_not_blocked() {
    let app = TestApp::new();
    for _ in 0..5 {
        app.login_raw(REGENTE_EMAIL, "bad", "web", DEVICE_A, Some("10.0.0.1")).await;
    }
    let other = app.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_B, Some("10.0.0.2")).await;
    assert_eq!(other.status, StatusCode::OK);
    // another email from the blocked IP is not blocked either
    let other_email = app.login_raw(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A, Some("10.0.0.1")).await;
    assert_eq!(other_email.status, StatusCode::OK);
}

#[tokio::test]
async fn uc01_block_ends_after_one_minute() {
    let app = TestApp::new();
    for _ in 0..5 {
        app.login_raw(REGENTE_EMAIL, "bad", "web", DEVICE_A, Some("10.0.0.1")).await;
    }
    app.clock.advance(Duration::seconds(61));
    let r = app.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_A, Some("10.0.0.1")).await;
    assert_eq!(r.status, StatusCode::OK);
}

#[tokio::test]
async fn uc01_success_resets_the_failure_counter() {
    let app = TestApp::new();
    for _ in 0..3 {
        app.login_raw(REGENTE_EMAIL, "bad", "web", DEVICE_A, None).await;
    }
    assert_eq!(app.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_A, None).await.status, StatusCode::OK);
    let r = app.login_raw(REGENTE_EMAIL, "bad", "web", DEVICE_A, None).await;
    assert_eq!(r.json()["remainingAttempts"], 4);
}

#[tokio::test]
async fn uc01_evil_origin_returns_403() {
    let app = TestApp::new();
    let r = app
        .write(
            Method::POST,
            "/api/auth/login",
            None,
            json!({"email": REGENTE_EMAIL, "pin": REGENTE_PIN, "client_mode": "web", "device_id": DEVICE_A}),
            &[("origin", "https://evil.example")],
        )
        .await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
    assert!(r.set_cookies().is_empty());
}

#[tokio::test]
async fn uc01_nosql_operator_in_pin_returns_400() {
    let app = TestApp::new();
    let r = app
        .post(
            "/api/auth/login",
            None,
            json!({"email": "a@b.c", "pin": {"$ne": ""}, "client_mode": "web", "device_id": DEVICE_A}),
        )
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    // no credential check happened, so no failure was counted
    let after = app.login_raw("a@b.c", "bad", "web", DEVICE_A, None).await;
    assert_eq!(after.json()["remainingAttempts"], 4);
}

#[tokio::test]
async fn uc01_invalid_device_id_returns_400_without_session() {
    let app = TestApp::new();
    for bad in ["not-a-uuid", "c232ab00-9414-11ec-b3c8-9f6bdeced846", ""] {
        let r = app.login_raw(REGENTE_EMAIL, REGENTE_PIN, "web", bad, None).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{bad}");
    }
    assert!(app.sessions.all().is_empty());
}

#[tokio::test]
async fn uc01_invalid_client_mode_returns_400_without_session() {
    let app = TestApp::new();
    let r = app.login_raw(REGENTE_EMAIL, REGENTE_PIN, "other", DEVICE_A, None).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert!(app.sessions.all().is_empty());
}

#[tokio::test]
async fn uc01_non_json_body_returns_400_invalid_json_payload() {
    let app = TestApp::new();
    let request = Request::builder()
        .method(Method::POST)
        .uri("/api/auth/login")
        .header(header::ORIGIN, APP_URL)
        .body(Body::from("this is not json"))
        .unwrap();
    let r = app.send(request).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json(), json!({"error": "Invalid JSON payload"}));
}

#[tokio::test]
async fn uc01_empty_email_or_pin_returns_400() {
    let app = TestApp::new();
    let r = app.login_raw("", REGENTE_PIN, "web", DEVICE_A, None).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    let r = app.login_raw(REGENTE_EMAIL, "", "web", DEVICE_A, None).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn uc01_unknown_fields_are_rejected() {
    let app = TestApp::new();
    let r = app
        .post(
            "/api/auth/login",
            None,
            json!({"email": REGENTE_EMAIL, "pin": REGENTE_PIN, "client_mode": "web", "device_id": DEVICE_A, "admin": true}),
        )
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn uc01_two_devices_have_two_active_sessions() {
    let app = TestApp::new();
    let a = app.login(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_A).await;
    let b = app.login(REGENTE_EMAIL, REGENTE_PIN, "web", DEVICE_B).await;
    assert_eq!(app.get("/api/auth/session", Some(&a)).await.status, StatusCode::OK);
    assert_eq!(app.get("/api/auth/session", Some(&b)).await.status, StatusCode::OK);
}

#[tokio::test]
async fn uc01_new_login_on_same_device_revokes_the_previous_session() {
    let app = TestApp::new();
    let first = app.login_conductor("web").await;
    let second = app.login_conductor("web").await;
    assert_eq!(app.get("/api/auth/session", Some(&first)).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(app.get("/api/auth/session", Some(&second)).await.status, StatusCode::OK);
    assert_eq!(app.sessions.all().len(), 1);
}

#[tokio::test]
async fn uc01_session_cap_revokes_the_least_recent_session() {
    let app = TestApp::with_config(config_with(&[("MAX_SESSIONS_PER_ACCOUNT", "2")]));
    let devices = [DEVICE_A, DEVICE_B, "9b8a7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d"];
    let mut cookies = Vec::new();
    for device in devices {
        cookies.push(app.login(REGENTE_EMAIL, REGENTE_PIN, "web", device).await);
        app.clock.advance(Duration::seconds(10));
    }
    assert_eq!(app.sessions.all().len(), 2);
    assert_eq!(app.get("/api/auth/session", Some(&cookies[0])).await.status, StatusCode::UNAUTHORIZED);
    assert_eq!(app.get("/api/auth/session", Some(&cookies[2])).await.status, StatusCode::OK);
}

#[tokio::test]
async fn uc01_stored_id_is_not_the_cookie_value() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let raw = cookie.trim_start_matches("coral_session=");
    assert!(raw.len() >= 43, "256 bits in base64url");
    for stored in app.sessions.all() {
        assert_ne!(stored.id_hash, raw);
        assert!(!format!("{stored:?}").contains(raw));
    }
}

// ================= UC-02: roles =================

#[tokio::test]
async fn uc02_chorister_cannot_create_songs() {
    let app = TestApp::new();
    let cookie = app.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    let r = app.post("/api/songs", Some(&cookie), json!({"title": "x"})).await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
    assert_eq!(app.songs.load(Ordering::SeqCst), 0);
}

#[tokio::test]
async fn uc02_no_cookie_returns_401() {
    let r = TestApp::new().get("/api/songs", None).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn uc02_unknown_cookie_returns_401() {
    let r = TestApp::new().get("/api/songs", Some("coral_session=does-not-exist")).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
    assert!(r.expires_cookie("coral_session"));
}

#[tokio::test]
async fn uc02_conductor_can_list_songs() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    assert_eq!(app.get("/api/songs", Some(&cookie)).await.status, StatusCode::OK);
}

#[tokio::test]
async fn uc02_chorister_cannot_purge_trash() {
    let app = TestApp::new();
    let cookie = app.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    let r = app.write(Method::DELETE, "/api/trash/purge", Some(&cookie), json!({}), &[]).await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn uc02_chorister_can_use_authenticated_only_route() {
    let app = TestApp::new();
    let cookie = app.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    assert_eq!(app.get("/api/me", Some(&cookie)).await.status, StatusCode::OK);
}

#[tokio::test]
async fn uc02_conductor_in_chorister_mode_gets_403_on_conductor_routes() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let r = app.post("/api/auth/mode", Some(&cookie), json!({"mode": "chorister"})).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["mode"], "chorister");
    assert_eq!(app.get("/api/songs", Some(&cookie)).await.status, StatusCode::FORBIDDEN);
    let r = app.post("/api/auth/mode", Some(&cookie), json!({"mode": "conductor"})).await;
    assert_eq!(r.json()["mode"], "conductor");
    assert_eq!(app.get("/api/songs", Some(&cookie)).await.status, StatusCode::OK);
}

#[tokio::test]
async fn uc02_chorister_cannot_switch_to_conductor_mode() {
    let app = TestApp::new();
    let cookie = app.login(CORALISTA_EMAIL, CORALISTA_PIN, "web", DEVICE_A).await;
    let r = app.post("/api/auth/mode", Some(&cookie), json!({"mode": "conductor"})).await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn uc02_mode_endpoint_reports_role_and_mode() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let r = app.get("/api/auth/mode", Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["role"], "conductor");
    assert_eq!(app.get("/api/auth/mode", None).await.status, StatusCode::UNAUTHORIZED);
}

// ================= UC-03: web inactivity =================

#[tokio::test]
async fn uc03_activity_at_10_minutes_keeps_session() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    app.clock.advance(Duration::minutes(10));
    let r = app.get("/api/auth/session", Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["authenticated"], true);
}

#[tokio::test]
async fn uc03_inactivity_limit_is_inclusive_at_15_minutes() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    app.clock.advance(Duration::minutes(15));
    assert_eq!(app.get("/api/auth/session", Some(&cookie)).await.status, StatusCode::OK);
}

#[tokio::test]
async fn uc03_16_minutes_of_inactivity_returns_401_and_expires_cookie() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    app.clock.advance(Duration::minutes(16));
    let r = app.get("/api/auth/session", Some(&cookie)).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
    assert!(r.expires_cookie("coral_session"));
    assert!(app.sessions.all().is_empty(), "expired session is revoked");
    // the same cookie never works again, even "within 15 minutes" of the failed call
    assert_eq!(app.get("/api/auth/session", Some(&cookie)).await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn uc03_acting_every_10_minutes_keeps_the_session_alive() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    for _ in 0..12 {
        app.clock.advance(Duration::minutes(10));
        assert_eq!(app.get("/api/auth/session", Some(&cookie)).await.status, StatusCode::OK);
    }
}

// ================= UC-04: PWA 30 days =================

async fn pwa_after(days_since_login: i64) -> (TestApp, Option<String>, Response) {
    let app = TestApp::new();
    let cookie = app.login_conductor("pwa_standalone").await;
    app.clock.advance(Duration::days(days_since_login));
    let r = app.get("/api/auth/session", Some(&cookie)).await;
    (app, Some(cookie), r)
}


#[tokio::test]
async fn uc04_login_sets_30_day_expiry() {
    let app = TestApp::new();
    let r = app.login_raw(REGENTE_EMAIL, REGENTE_PIN, "pwa_standalone", DEVICE_A, None).await;
    assert_eq!(parse_time(&r.json()["expiresAt"]), start_time() + Duration::days(30));
    assert!(r.set_cookies().iter().any(|c| c.starts_with("coral_session=") && c.contains("Max-Age=")));
}

#[tokio::test]
async fn uc04_renews_with_4_days_left() {
    let (app, _, r) = pwa_after(26).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(parse_time(&r.json()["expiresAt"]), start_time() + Duration::days(26) + Duration::days(30));
    drop(app);
}

#[tokio::test]
async fn uc04_renews_with_exactly_5_days_left() {
    let (_, _, r) = pwa_after(25).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(parse_time(&r.json()["expiresAt"]), start_time() + Duration::days(25) + Duration::days(30));
}

#[tokio::test]
async fn uc04_does_not_renew_with_6_days_left() {
    let (_, _, r) = pwa_after(24).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(parse_time(&r.json()["expiresAt"]), start_time() + Duration::days(30));
}

#[tokio::test]
async fn uc04_expired_session_returns_401_and_is_not_renewed() {
    let (app, cookie, r) = pwa_after(31).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
    let again = app.get("/api/auth/session", cookie.as_deref()).await;
    assert_eq!(again.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn uc04_second_action_inside_the_window_keeps_the_new_expiry() {
    let app = TestApp::new();
    let cookie = app.login_conductor("pwa_standalone").await;
    app.clock.advance(Duration::days(26));
    let first = app.get("/api/auth/session", Some(&cookie)).await.json();
    app.clock.advance(Duration::minutes(1));
    let second = app.get("/api/auth/session", Some(&cookie)).await.json();
    assert_eq!(first["expiresAt"], second["expiresAt"]);
}

#[tokio::test]
async fn uc04_pwa_session_ignores_the_15_minute_rule() {
    let app = TestApp::new();
    let cookie = app.login_conductor("pwa_standalone").await;
    app.clock.advance(Duration::days(3));
    assert_eq!(app.get("/api/auth/session", Some(&cookie)).await.status, StatusCode::OK);
}

// ================= UC-05: logout and legacy cookie =================

#[tokio::test]
async fn uc05_logout_returns_204_expires_cookie_and_revokes() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let r = app.post("/api/auth/logout", Some(&cookie), json!({})).await;
    assert_eq!(r.status, StatusCode::NO_CONTENT);
    assert!(r.expires_cookie("coral_session"));
    assert!(app.sessions.all().is_empty());
    assert_eq!(app.get("/api/auth/session", Some(&cookie)).await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn uc05_logout_is_idempotent() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    assert_eq!(app.post("/api/auth/logout", Some(&cookie), json!({})).await.status, StatusCode::NO_CONTENT);
    assert_eq!(app.post("/api/auth/logout", Some(&cookie), json!({})).await.status, StatusCode::NO_CONTENT);
    assert_eq!(app.post("/api/auth/logout", None, json!({})).await.status, StatusCode::NO_CONTENT);
}

#[tokio::test]
async fn uc05_logout_with_evil_origin_returns_403_and_keeps_the_session() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let r = app
        .write(Method::POST, "/api/auth/logout", Some(&cookie), json!({}), &[("origin", "https://evil.example")])
        .await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
    assert_eq!(app.get("/api/auth/session", Some(&cookie)).await.status, StatusCode::OK);
}

#[tokio::test]
async fn uc05_legacy_cookie_alone_returns_401_and_expires_it() {
    let app = TestApp::new();
    let r = app.get("/api/songs", Some("choirmember_regente_session=sealed-old-value")).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
    assert!(r.expires_cookie("choirmember_regente_session"));
}

#[tokio::test]
async fn uc05_with_both_cookies_only_the_new_one_counts_and_old_is_expired() {
    let app = TestApp::new();
    let cookie = app.login_conductor("web").await;
    let both = format!("{cookie}; choirmember_regente_session=old");
    let r = app.get("/api/songs", Some(&both)).await;
    assert_eq!(r.status, StatusCode::OK);
    assert!(r.expires_cookie("choirmember_regente_session"));
}

#[tokio::test]
async fn uc05_legacy_cookie_never_authenticates() {
    let app = TestApp::new();
    app.login_conductor("web").await;
    let r = app.get("/api/auth/session", Some("choirmember_regente_session=anything")).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
}
