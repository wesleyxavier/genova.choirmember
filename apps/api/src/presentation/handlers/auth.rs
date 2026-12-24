use axum::extract::{Query, State};
use axum::http::{header, HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};
use time::format_description::well_known::Rfc3339;

use crate::application::auth_service::{LoginError, LoginInput};
use crate::application::social_auth_service::SocialLoginError;
use crate::di::AppState;
use crate::domain::session::{normalize_device_id, ClientMode, Role, Session};
use crate::infrastructure::google_oauth::{
    expire_oauth_state_cookie, generate_pkce_pair, generate_state, oauth_state_cookie,
    open_oauth_state, percent_encode, seal_oauth_state, verify_state_match, OAuthStatePayload,
    OAUTH_STATE_COOKIE, OAUTH_STATE_TTL_SECS,
};
use crate::presentation::cookies::{expire_cookie, read_cookie, session_cookie, SESSION_COOKIE};
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{AuthenticatedSession, ClientIp, JsonBody};

const MAX_EMAIL_LENGTH: usize = 254;
const MAX_PIN_LENGTH: usize = 256;

#[derive(Debug, Deserialize)]
pub struct GoogleStartQuery {
    client_mode: Option<String>,
    device_id: Option<String>,
    next: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct GoogleCallbackQuery {
    code: Option<String>,
    state: Option<String>,
    error: Option<String>,
}

fn sanitize_next_path(raw: Option<&str>) -> String {
    let Some(candidate) = raw.map(str::trim).filter(|s| !s.is_empty()) else {
        return "/".to_string();
    };
    if !candidate.starts_with('/')
        || candidate.starts_with("//")
        || candidate.contains('\\')
        || candidate.contains('\r')
        || candidate.contains('\n')
    {
        return "/".to_string();
    }
    candidate.to_string()
}

fn redirect_found(location: &str) -> Response {
    (StatusCode::FOUND, [(header::LOCATION, location.to_string())]).into_response()
}

fn callback_redirect(location: &str, secure: bool) -> Response {
    let mut response = redirect_found(location);
    if let Ok(value) = expire_oauth_state_cookie(secure).parse() {
        response.headers_mut().append(header::SET_COOKIE, value);
    }
    response
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct LoginRequest {
    email: String,
    /// The field keeps the name `pin` in the API contract.
    pin: String,
    client_mode: String,
    device_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ModeRequest {
    mode: String,
}

fn rfc3339(value: time::OffsetDateTime) -> String {
    value.format(&Rfc3339).unwrap_or_default()
}

fn session_json(session: &Session) -> Value {
    json!({
        "authenticated": true,
        "role": session.role.as_str(),
        "mode": session.mode.as_str(),
        "expiresAt": rfc3339(session.expires_at),
    })
}

pub async fn login(
    State(state): State<AppState>,
    ClientIp(ip): ClientIp,
    JsonBody(body): JsonBody<LoginRequest>,
) -> Result<Response, ApiError> {
    if body.email.len() > MAX_EMAIL_LENGTH || body.pin.len() > MAX_PIN_LENGTH {
        return Err(ApiError::bad_request("Invalid request body"));
    }
    let client_mode = ClientMode::parse(&body.client_mode)
        .ok_or_else(|| ApiError::bad_request("client_mode must be 'web' or 'pwa_standalone'"))?;
    let device_id = normalize_device_id(&body.device_id)
        .ok_or_else(|| ApiError::bad_request("device_id must be a UUID v4"))?;

    let result = state
        .auth
        .login(LoginInput { email: body.email, pin: body.pin, client_mode, device_id, ip })
        .await;

    match result {
        Ok(success) => {
            let cookie = session_cookie(&success.session_id, client_mode, state.config.is_https());
            let mut response = (StatusCode::OK, Json(session_json(&success.session))).into_response();
            response.headers_mut().append(header::SET_COOKIE, cookie.parse().map_err(|e| ApiError::internal(&e))?);
            Ok(response)
        }
        Err(LoginError::MissingFields) => Err(ApiError::bad_request("Email and PIN are required")),
        Err(LoginError::Blocked { retry_after_seconds }) => Err(too_many(retry_after_seconds, None)),
        Err(LoginError::NowBlocked { retry_after_seconds }) => Err(too_many(retry_after_seconds, Some(0))),
        Err(LoginError::InvalidCredentials { remaining_attempts }) => Err(ApiError::with_body(
            StatusCode::UNAUTHORIZED,
            json!({ "error": "Invalid email or PIN", "remainingAttempts": remaining_attempts }),
        )),
        Err(LoginError::Misconfigured) => Err(ApiError::new(
            StatusCode::INTERNAL_SERVER_ERROR,
            "Credentials are not configured",
        )),
        Err(LoginError::Repository(e)) => Err(e.into()),
    }
}

pub async fn google_start(
    State(state): State<AppState>,
    Query(query): Query<GoogleStartQuery>,
) -> Result<Response, ApiError> {
    let raw_mode = query
        .client_mode
        .as_deref()
        .ok_or_else(|| ApiError::bad_request("client_mode must be 'web' or 'pwa_standalone'"))?;
    let client_mode = ClientMode::parse(raw_mode)
        .ok_or_else(|| ApiError::bad_request("client_mode must be 'web' or 'pwa_standalone'"))?;
    let raw_device_id = query
        .device_id
        .as_deref()
        .ok_or_else(|| ApiError::bad_request("device_id must be a UUID v4"))?;
    let device_id = normalize_device_id(raw_device_id)
        .ok_or_else(|| ApiError::bad_request("device_id must be a UUID v4"))?;

    let Some(social_auth) = state.social_auth.as_ref() else {
        return Ok(redirect_found("/entrar?socialError=providerUnavailable"));
    };

    let (code_verifier, code_challenge) = generate_pkce_pair();
    let oauth_state = generate_state();
    let next = sanitize_next_path(query.next.as_deref());
    let now_unix = state.sessions.now().unix_timestamp();

    let payload = OAuthStatePayload {
        state: oauth_state.clone(),
        code_verifier,
        client_mode: client_mode.as_str().to_string(),
        device_id,
        next,
        exp: now_unix + OAUTH_STATE_TTL_SECS,
    };
    let sealed = seal_oauth_state(&state.config.session_secret, &payload);
    let cookie = oauth_state_cookie(&sealed, state.config.is_https());

    let redirect_uri = format!("{}/api/auth/google/callback", state.config.app_origin);
    let auth_url = social_auth.start_login(&redirect_uri, &oauth_state, &code_challenge);

    let mut response = redirect_found(&auth_url);
    response
        .headers_mut()
        .append(header::SET_COOKIE, cookie.parse().map_err(|e| ApiError::internal(&e))?);
    Ok(response)
}

pub async fn google_callback(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(query): Query<GoogleCallbackQuery>,
) -> Response {
    let secure = state.config.is_https();

    if query.error.as_deref().map(str::trim).filter(|s| !s.is_empty()).is_some() {
        return callback_redirect("/entrar?socialError=oauth", secure);
    }

    let Some(social_auth) = state.social_auth.as_ref() else {
        return callback_redirect("/entrar?socialError=providerUnavailable", secure);
    };

    let Some(sealed_cookie) = read_cookie(&headers, OAUTH_STATE_COOKIE) else {
        return callback_redirect("/entrar?socialError=invalidSession", secure);
    };
    let now_unix = state.sessions.now().unix_timestamp();
    let Some(payload) = open_oauth_state(&state.config.session_secret, &sealed_cookie, now_unix) else {
        return callback_redirect("/entrar?socialError=invalidSession", secure);
    };

    let Some(returned_state) = query.state.as_deref() else {
        return callback_redirect("/entrar?socialError=invalidSession", secure);
    };
    if !verify_state_match(&payload.state, returned_state) {
        return callback_redirect("/entrar?socialError=invalidSession", secure);
    }

    let Some(code) = query.code.as_deref().map(str::trim).filter(|s| !s.is_empty()) else {
        return callback_redirect("/entrar?socialError=invalidSession", secure);
    };

    let Some(client_mode) = ClientMode::parse(&payload.client_mode) else {
        return callback_redirect("/entrar?socialError=invalidSession", secure);
    };
    let Some(device_id) = normalize_device_id(&payload.device_id) else {
        return callback_redirect("/entrar?socialError=invalidSession", secure);
    };

    let redirect_uri = format!("{}/api/auth/google/callback", state.config.app_origin);
    let result = social_auth
        .complete_login(code, &payload.code_verifier, &redirect_uri, client_mode, device_id)
        .await;

    match result {
        Ok(success) => {
            let safe_next = sanitize_next_path(Some(&payload.next));
            let mut response = callback_redirect(&safe_next, secure);
            let session_hdr = session_cookie(&success.session_id, client_mode, secure);
            if let Ok(value) = session_hdr.parse() {
                response.headers_mut().append(header::SET_COOKIE, value);
            }
            response
        }
        Err(SocialLoginError::NotAllowed { email }) => {
            let target = format!(
                "/entrar?socialError=MEMBER_NOT_ALLOWED&email={}",
                percent_encode(&email)
            );
            callback_redirect(&target, secure)
        }
        Err(SocialLoginError::EmailNotVerified) => {
            callback_redirect("/entrar?socialError=EMAIL_NOT_VERIFIED", secure)
        }
        Err(SocialLoginError::InvalidCode) => {
            callback_redirect("/entrar?socialError=invalidSession", secure)
        }
        Err(SocialLoginError::ProviderUnavailable) | Err(SocialLoginError::Repository(_)) => {
            callback_redirect("/entrar?socialError=providerUnavailable", secure)
        }
    }
}

fn too_many(retry_after_seconds: i64, remaining: Option<u32>) -> ApiError {
    let mut body = json!({ "error": "Too many failed attempts", "retryAfterSeconds": retry_after_seconds });
    if let Some(remaining) = remaining {
        body["remainingAttempts"] = json!(remaining);
    }
    ApiError::with_body(StatusCode::TOO_MANY_REQUESTS, body)
        .with_header(header::RETRY_AFTER, retry_after_seconds.to_string())
}

pub async fn session(AuthenticatedSession(session): AuthenticatedSession) -> Json<Value> {
    Json(session_json(&session))
}

pub async fn get_mode(AuthenticatedSession(session): AuthenticatedSession) -> Json<Value> {
    Json(session_json(&session))
}

pub async fn set_mode(
    State(state): State<AppState>,
    AuthenticatedSession(session): AuthenticatedSession,
    JsonBody(body): JsonBody<ModeRequest>,
) -> Result<Json<Value>, ApiError> {
    let mode = Role::parse(&body.mode)
        .ok_or_else(|| ApiError::bad_request("Mode must be 'conductor' or 'chorister'"))?;
    let updated = state.sessions.switch_mode(&session, mode).await?;
    Ok(Json(session_json(&updated)))
}

/// Idempotent: always `204`, even without a session.
pub async fn logout(State(state): State<AppState>, headers: HeaderMap) -> Result<Response, ApiError> {
    if let Some(raw_id) = read_cookie(&headers, SESSION_COOKIE) {
        state.sessions.revoke(&raw_id).await?;
    }
    let cookie = expire_cookie(SESSION_COOKIE, state.config.is_https());
    let mut response = StatusCode::NO_CONTENT.into_response();
    response.headers_mut().append(header::SET_COOKIE, cookie.parse().map_err(|e| ApiError::internal(&e))?);
    Ok(response)
}
