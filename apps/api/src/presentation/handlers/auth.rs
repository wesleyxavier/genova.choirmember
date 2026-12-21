use axum::extract::State;
use axum::http::{header, HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::Deserialize;
use serde_json::{json, Value};
use time::format_description::well_known::Rfc3339;

use crate::application::auth_service::{LoginError, LoginInput};
use crate::application::social_auth_service::{SocialLoginError, SocialLoginInput};
use crate::di::AppState;
use crate::domain::session::{normalize_device_id, ClientMode, Role, Session};
use crate::presentation::cookies::{expire_cookie, read_cookie, session_cookie, SESSION_COOKIE};
use crate::presentation::error::ApiError;
use crate::presentation::extractors::{AuthenticatedSession, ClientIp, JsonBody};

const MAX_EMAIL_LENGTH: usize = 254;
const MAX_PIN_LENGTH: usize = 256;
const MAX_JWT_LENGTH: usize = 8192;

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SocialLoginRequest {
    jwt: String,
    client_mode: String,
    device_id: String,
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

pub async fn social_login(
    State(state): State<AppState>,
    JsonBody(body): JsonBody<SocialLoginRequest>,
) -> Result<Response, ApiError> {
    let jwt = body.jwt.trim();
    if jwt.is_empty() || jwt.len() > MAX_JWT_LENGTH {
        return Err(ApiError::bad_request("jwt is required"));
    }
    let client_mode = ClientMode::parse(&body.client_mode)
        .ok_or_else(|| ApiError::bad_request("client_mode must be 'web' or 'pwa_standalone'"))?;
    let device_id = normalize_device_id(&body.device_id)
        .ok_or_else(|| ApiError::bad_request("device_id must be a UUID v4"))?;

    let Some(social_auth) = state.social_auth.as_ref() else {
        return Err(ApiError::new(
            StatusCode::SERVICE_UNAVAILABLE,
            "Social login is not configured",
        ));
    };

    let result = social_auth
        .login_social(SocialLoginInput {
            jwt: jwt.to_string(),
            client_mode,
            device_id,
        })
        .await;

    match result {
        Ok(success) => {
            let cookie = session_cookie(&success.session_id, client_mode, state.config.is_https());
            let mut response = (StatusCode::OK, Json(session_json(&success.session))).into_response();
            response
                .headers_mut()
                .append(header::SET_COOKIE, cookie.parse().map_err(|e| ApiError::internal(&e))?);
            Ok(response)
        }
        Err(SocialLoginError::InvalidJwt) => Err(ApiError::new(
            StatusCode::UNAUTHORIZED,
            "Invalid or expired social session",
        )),
        Err(SocialLoginError::ProviderUnavailable) => Err(ApiError::new(
            StatusCode::BAD_GATEWAY,
            "Social authentication provider unavailable",
        )),
        Err(SocialLoginError::EmailNotVerified) => Err(ApiError::with_body(
            StatusCode::FORBIDDEN,
            json!({
                "code": "EMAIL_NOT_VERIFIED",
                "error": "Email address is not verified by the provider",
            }),
        )),
        Err(SocialLoginError::NotAllowed { email }) => Err(ApiError::with_body(
            StatusCode::FORBIDDEN,
            json!({
                "code": "MEMBER_NOT_ALLOWED",
                "email": email,
                "error": format!("Acesso não liberado. Peça ao regente para convidar {email}"),
            }),
        )),
        Err(SocialLoginError::Repository(e)) => Err(e.into()),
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
