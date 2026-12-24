//! Direct Google OAuth 2.0 (Authorization Code + PKCE S256) adapter and
//! HMAC-signed `coral_oauth_state` cookie helpers.
//! Zero extra crates: reuses `reqwest`, `hmac`, `sha2`, `base64`, `rand`, `subtle`.

use std::time::Duration;

use async_trait::async_trait;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use hmac::{Hmac, KeyInit, Mac};
use rand::RngExt;
use reqwest::{header, Client, StatusCode};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;

use crate::application::ports::{GoogleOAuthProvider, SocialIdentity, SocialVerifyError};

pub const GOOGLE_AUTH_ENDPOINT: &str = "https://accounts.google.com/o/oauth2/v2/auth";
pub const GOOGLE_TOKEN_ENDPOINT: &str = "https://oauth2.googleapis.com/token";
pub const GOOGLE_USERINFO_ENDPOINT: &str = "https://openidconnect.googleapis.com/v1/userinfo";

pub const OAUTH_STATE_COOKIE: &str = "coral_oauth_state";
pub const OAUTH_STATE_TTL_SECS: i64 = 600;
const OAUTH_STATE_COOKIE_PATH: &str = "/api/auth/google/callback";

/// Minimal RFC 3986 percent-encoding for URL query params and `application/x-www-form-urlencoded` bodies.
pub fn percent_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for byte in input.bytes() {
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'~') {
            out.push(byte as char);
        } else {
            use std::fmt::Write;
            let _ = write!(out, "%{byte:02X}");
        }
    }
    out
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct OAuthStatePayload {
    pub state: String,
    pub code_verifier: String,
    pub client_mode: String,
    pub device_id: String,
    pub next: String,
    pub exp: i64,
}

fn random_b64url_32() -> String {
    let mut bytes = [0u8; 32];
    rand::rng().fill(&mut bytes);
    URL_SAFE_NO_PAD.encode(bytes)
}

/// Generates a PKCE `(code_verifier, code_challenge)` pair using S256.
pub fn generate_pkce_pair() -> (String, String) {
    let verifier = random_b64url_32();
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    (verifier, challenge)
}

/// Generates a cryptographically random CSRF `state` token.
pub fn generate_state() -> String {
    random_b64url_32()
}

fn compute_hmac(secret: &str, data: &[u8]) -> [u8; 32] {
    let mut mac = <Hmac<Sha256> as KeyInit>::new_from_slice(secret.as_bytes())
        .expect("HMAC accepts keys of any length");
    mac.update(data);
    mac.finalize().into_bytes().into()
}

/// Seals `payload` as `<base64url(json)>.<base64url(hmac_sha256)>`.
pub fn seal_oauth_state(secret: &str, payload: &OAuthStatePayload) -> String {
    let json = serde_json::to_vec(payload).expect("OAuthStatePayload serialization cannot fail");
    let encoded_payload = URL_SAFE_NO_PAD.encode(&json);
    let sig = compute_hmac(secret, encoded_payload.as_bytes());
    let encoded_sig = URL_SAFE_NO_PAD.encode(sig);
    format!("{encoded_payload}.{encoded_sig}")
}

/// Verifies HMAC signature in constant time and checks `exp >= now_unix`.
pub fn open_oauth_state(secret: &str, cookie_val: &str, now_unix: i64) -> Option<OAuthStatePayload> {
    let (encoded_payload, encoded_sig) = cookie_val.split_once('.')?;
    if encoded_payload.is_empty() || encoded_sig.is_empty() || encoded_sig.contains('.') {
        return None;
    }
    let expected_sig = compute_hmac(secret, encoded_payload.as_bytes());
    let provided_sig = URL_SAFE_NO_PAD.decode(encoded_sig).ok()?;
    if provided_sig.len() != expected_sig.len() {
        return None;
    }
    if !bool::from(provided_sig.as_slice().ct_eq(expected_sig.as_slice())) {
        return None;
    }
    let json = URL_SAFE_NO_PAD.decode(encoded_payload).ok()?;
    let payload: OAuthStatePayload = serde_json::from_slice(&json).ok()?;
    if payload.exp < now_unix {
        return None;
    }
    Some(payload)
}

/// Constant-time comparison of expected vs returned OAuth `state`.
pub fn verify_state_match(expected: &str, actual: &str) -> bool {
    let a = expected.as_bytes();
    let b = actual.as_bytes();
    a.len() == b.len() && bool::from(a.ct_eq(b))
}

pub fn oauth_state_cookie(value: &str, secure: bool) -> String {
    let mut cookie = format!(
        "{OAUTH_STATE_COOKIE}={value}; HttpOnly; SameSite=Lax; Path={OAUTH_STATE_COOKIE_PATH}; Max-Age={OAUTH_STATE_TTL_SECS}"
    );
    if secure {
        cookie.push_str("; Secure");
    }
    cookie
}

pub fn expire_oauth_state_cookie(secure: bool) -> String {
    let mut cookie = format!(
        "{OAUTH_STATE_COOKIE}=; HttpOnly; SameSite=Lax; Path={OAUTH_STATE_COOKIE_PATH}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT"
    );
    if secure {
        cookie.push_str("; Secure");
    }
    cookie
}

#[derive(Debug, Deserialize)]
struct GoogleTokenResponse {
    access_token: String,
}

#[derive(Debug, Deserialize)]
struct GoogleUserInfoResponse {
    email: String,
    #[serde(default)]
    email_verified: bool,
    #[serde(default)]
    name: Option<String>,
}

/// Google OAuth 2.0 client using Authorization Code + PKCE S256.
/// Never logs `client_secret`, `code`, `code_verifier`, or `access_token`.
pub struct GoogleOAuthClient {
    client_id: String,
    client_secret: String,
    auth_endpoint: String,
    token_endpoint: String,
    userinfo_endpoint: String,
    client: Client,
}

impl GoogleOAuthClient {
    pub fn new(client_id: String, client_secret: String, timeout_secs: u64) -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(timeout_secs.max(1)))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self {
            client_id,
            client_secret,
            auth_endpoint: GOOGLE_AUTH_ENDPOINT.to_string(),
            token_endpoint: GOOGLE_TOKEN_ENDPOINT.to_string(),
            userinfo_endpoint: GOOGLE_USERINFO_ENDPOINT.to_string(),
            client,
        }
    }

    #[cfg(test)]
    fn with_endpoints(
        client_id: String,
        client_secret: String,
        auth_endpoint: String,
        token_endpoint: String,
        userinfo_endpoint: String,
        timeout: Duration,
    ) -> Self {
        let client = Client::builder().timeout(timeout).build().unwrap();
        Self {
            client_id,
            client_secret,
            auth_endpoint,
            token_endpoint,
            userinfo_endpoint,
            client,
        }
    }
}

#[async_trait]
impl GoogleOAuthProvider for GoogleOAuthClient {
    fn authorization_url(&self, redirect_uri: &str, state: &str, code_challenge: &str) -> String {
        format!(
            "{}?client_id={}&redirect_uri={}&response_type=code&scope={}&state={}&code_challenge={}&code_challenge_method=S256&prompt=select_account",
            self.auth_endpoint,
            percent_encode(&self.client_id),
            percent_encode(redirect_uri),
            percent_encode("openid email profile"),
            percent_encode(state),
            percent_encode(code_challenge),
        )
    }

    async fn exchange_code(
        &self,
        code: &str,
        code_verifier: &str,
        redirect_uri: &str,
    ) -> Result<SocialIdentity, SocialVerifyError> {
        let body = format!(
            "code={}&client_id={}&client_secret={}&redirect_uri={}&grant_type=authorization_code&code_verifier={}",
            percent_encode(code),
            percent_encode(&self.client_id),
            percent_encode(&self.client_secret),
            percent_encode(redirect_uri),
            percent_encode(code_verifier),
        );

        let token_res = self
            .client
            .post(&self.token_endpoint)
            .header(header::CONTENT_TYPE, "application/x-www-form-urlencoded")
            .body(body)
            .send()
            .await
            .map_err(|_| {
                tracing::warn!("google oauth token exchange request failed");
                SocialVerifyError::ProviderUnavailable
            })?;

        let token_status = token_res.status();
        if matches!(token_status, StatusCode::BAD_REQUEST | StatusCode::UNAUTHORIZED) {
            return Err(SocialVerifyError::InvalidCode);
        }
        if !token_status.is_success() {
            tracing::warn!(
                status = token_status.as_u16(),
                "google oauth token exchange returned error status"
            );
            return Err(SocialVerifyError::ProviderUnavailable);
        }

        let token_body: GoogleTokenResponse = token_res.json().await.map_err(|_| {
            tracing::warn!("google oauth token exchange returned invalid json");
            SocialVerifyError::ProviderUnavailable
        })?;

        if token_body.access_token.trim().is_empty() {
            tracing::warn!("google oauth token exchange returned empty access token");
            return Err(SocialVerifyError::ProviderUnavailable);
        }

        let userinfo_res = self
            .client
            .get(&self.userinfo_endpoint)
            .bearer_auth(&token_body.access_token)
            .send()
            .await
            .map_err(|_| {
                tracing::warn!("google oauth userinfo request failed");
                SocialVerifyError::ProviderUnavailable
            })?;

        let userinfo_status = userinfo_res.status();
        if matches!(userinfo_status, StatusCode::BAD_REQUEST | StatusCode::UNAUTHORIZED) {
            return Err(SocialVerifyError::InvalidCode);
        }
        if !userinfo_status.is_success() {
            tracing::warn!(
                status = userinfo_status.as_u16(),
                "google oauth userinfo returned error status"
            );
            return Err(SocialVerifyError::ProviderUnavailable);
        }

        let userinfo: GoogleUserInfoResponse = userinfo_res.json().await.map_err(|_| {
            tracing::warn!("google oauth userinfo returned invalid json");
            SocialVerifyError::ProviderUnavailable
        })?;

        let display_name = userinfo
            .name
            .map(|n| n.trim().to_string())
            .filter(|n| !n.is_empty());

        Ok(SocialIdentity {
            email: userinfo.email,
            email_verified: userinfo.email_verified,
            display_name,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderMap;
    use axum::response::IntoResponse;
    use axum::routing::{get, post};
    use axum::{Json, Router};
    use serde_json::json;
    use tokio::net::TcpListener;

    async fn spawn_mock(app: Router) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            axum::serve(listener, app).await.unwrap();
        });
        format!("http://{addr}")
    }

    #[test]
    fn authorization_url_encodes_all_required_pkce_params() {
        let client = GoogleOAuthClient::new("cid-1".into(), "secret-1".into(), 5);
        let url = client.authorization_url(
            "https://coral.example/api/auth/google/callback",
            "st_abc+123",
            "ch_xyz-456",
        );
        assert!(url.starts_with("https://accounts.google.com/o/oauth2/v2/auth?"));
        assert!(url.contains("client_id=cid-1"));
        assert!(url.contains("redirect_uri=https%3A%2F%2Fcoral.example%2Fapi%2Fauth%2Fgoogle%2Fcallback"));
        assert!(url.contains("response_type=code"));
        assert!(url.contains("scope=openid%20email%20profile"));
        assert!(url.contains("state=st_abc%2B123"));
        assert!(url.contains("code_challenge=ch_xyz-456"));
        assert!(url.contains("code_challenge_method=S256"));
        assert!(url.contains("prompt=select_account"));
        assert!(!url.contains("secret-1"));
    }

    #[test]
    fn pkce_pair_produces_matching_s256_challenge() {
        let (verifier, challenge) = generate_pkce_pair();
        assert!(verifier.len() >= 43);
        let expected = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
        assert_eq!(challenge, expected);
    }

    #[test]
    fn oauth_state_cookie_roundtrip_tamper_and_expiry() {
        let secret = "0123456789abcdef0123456789abcdef";
        let payload = OAuthStatePayload {
            state: "st-1".into(),
            code_verifier: "ver-1".into(),
            client_mode: "web".into(),
            device_id: "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e".into(),
            next: "/biblioteca".into(),
            exp: 1_700_000_600,
        };
        let sealed = seal_oauth_state(secret, &payload);
        assert_eq!(open_oauth_state(secret, &sealed, 1_700_000_000), Some(payload.clone()));
        assert_eq!(open_oauth_state(secret, &sealed, 1_700_000_601), None);
        assert_eq!(open_oauth_state("wrong-secret-0123456789abcdef012", &sealed, 1_700_000_000), None);

        let (p, s) = sealed.split_once('.').unwrap();
        let tampered = format!("{p}X.{s}");
        assert_eq!(open_oauth_state(secret, &tampered, 1_700_000_000), None);
        assert!(verify_state_match("abc", "abc"));
        assert!(!verify_state_match("abc", "abd"));
        assert!(!verify_state_match("abc", "ab"));

        let c_https = oauth_state_cookie(&sealed, true);
        assert!(c_https.contains("HttpOnly"));
        assert!(c_https.contains("SameSite=Lax"));
        assert!(c_https.contains("Path=/api/auth/google/callback"));
        assert!(c_https.contains("Max-Age=600"));
        assert!(c_https.contains("; Secure"));

        let c_http = expire_oauth_state_cookie(false);
        assert!(c_http.contains("Max-Age=0"));
        assert!(c_http.contains("Path=/api/auth/google/callback"));
        assert!(!c_http.contains("; Secure"));
    }

    #[tokio::test]
    async fn exchange_code_handles_200_400_401_500_bad_json_and_timeout() {
        let app = Router::new()
            .route(
                "/token",
                post(|headers: HeaderMap, body: String| async move {
                    let ct = headers
                        .get(header::CONTENT_TYPE)
                        .and_then(|v| v.to_str().ok())
                        .unwrap_or("");
                    if ct != "application/x-www-form-urlencoded" {
                        return StatusCode::BAD_REQUEST.into_response();
                    }
                    if body.contains("code=good-code")
                        && body.contains("client_id=cid")
                        && body.contains("client_secret=csec")
                        && body.contains("grant_type=authorization_code")
                        && body.contains("code_verifier=ver-1")
                    {
                        (StatusCode::OK, Json(json!({ "access_token": "tok-ok" }))).into_response()
                    } else if body.contains("code=bad-code") {
                        (StatusCode::BAD_REQUEST, Json(json!({ "error": "invalid_grant" }))).into_response()
                    } else if body.contains("code=unauth-code") {
                        (StatusCode::UNAUTHORIZED, Json(json!({ "error": "unauthorized_client" }))).into_response()
                    } else if body.contains("code=err-code") {
                        StatusCode::INTERNAL_SERVER_ERROR.into_response()
                    } else if body.contains("code=bad-json-code") {
                        (StatusCode::OK, "not-json").into_response()
                    } else if body.contains("code=slow-code") {
                        tokio::time::sleep(Duration::from_millis(300)).await;
                        (StatusCode::OK, Json(json!({ "access_token": "tok-ok" }))).into_response()
                    } else if body.contains("code=userinfo-err") {
                        (StatusCode::OK, Json(json!({ "access_token": "tok-err" }))).into_response()
                    } else {
                        StatusCode::BAD_REQUEST.into_response()
                    }
                }),
            )
            .route(
                "/userinfo",
                get(|headers: HeaderMap| async move {
                    let auth = headers
                        .get(header::AUTHORIZATION)
                        .and_then(|v| v.to_str().ok())
                        .unwrap_or("");
                    match auth {
                        "Bearer tok-ok" => (
                            StatusCode::OK,
                            Json(json!({
                                "email": "Maria@Gmail.com",
                                "email_verified": true,
                                "name": "  Maria Silva  "
                            })),
                        )
                            .into_response(),
                        "Bearer tok-err" => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
                        _ => StatusCode::UNAUTHORIZED.into_response(),
                    }
                }),
            );

        let base = spawn_mock(app).await;
        let client = GoogleOAuthClient::with_endpoints(
            "cid".into(),
            "csec".into(),
            format!("{base}/auth"),
            format!("{base}/token"),
            format!("{base}/userinfo"),
            Duration::from_millis(120),
        );

        let ok = client
            .exchange_code("good-code", "ver-1", "http://localhost/cb")
            .await
            .unwrap();
        assert_eq!(ok.email, "Maria@Gmail.com");
        assert!(ok.email_verified);
        assert_eq!(ok.display_name.as_deref(), Some("Maria Silva"));

        assert_eq!(
            client.exchange_code("bad-code", "ver-1", "http://localhost/cb").await,
            Err(SocialVerifyError::InvalidCode)
        );
        assert_eq!(
            client.exchange_code("unauth-code", "ver-1", "http://localhost/cb").await,
            Err(SocialVerifyError::InvalidCode)
        );
        assert_eq!(
            client.exchange_code("err-code", "ver-1", "http://localhost/cb").await,
            Err(SocialVerifyError::ProviderUnavailable)
        );
        assert_eq!(
            client.exchange_code("bad-json-code", "ver-1", "http://localhost/cb").await,
            Err(SocialVerifyError::ProviderUnavailable)
        );
        assert_eq!(
            client.exchange_code("slow-code", "ver-1", "http://localhost/cb").await,
            Err(SocialVerifyError::ProviderUnavailable)
        );
        assert_eq!(
            client.exchange_code("userinfo-err", "ver-1", "http://localhost/cb").await,
            Err(SocialVerifyError::ProviderUnavailable)
        );
    }
}
