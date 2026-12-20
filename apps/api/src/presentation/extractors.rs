use axum::body::Bytes;
use axum::extract::{FromRequest, FromRequestParts, Request};
use axum::http::{header, request::Parts, StatusCode};
use serde::de::DeserializeOwned;
use serde_json::Value;

use super::cookies::{expire_cookie, read_cookie, SESSION_COOKIE};
use super::error::ApiError;
use crate::application::session_service::AuthError;
use crate::di::AppState;
use crate::domain::session::{Role, Session};

/// A valid session of any role. Missing, unknown or expired sessions give `401`.
pub struct AuthenticatedSession(pub Session);

impl FromRequestParts<AppState> for AuthenticatedSession {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        let Some(raw_id) = read_cookie(&parts.headers, SESSION_COOKIE) else {
            return Err(ApiError::unauthorized());
        };
        match state.sessions.authenticate(&raw_id).await {
            Ok(session) => Ok(AuthenticatedSession(session)),
            Err(AuthError::Unauthorized) => Err(ApiError::unauthorized()
                .with_header(header::SET_COOKIE, expire_cookie(SESSION_COOKIE, state.config.is_https()))),
            Err(other) => Err(other.into()),
        }
    }
}

/// A conductor session in conductor mode. A chorister gets `403`.
/// Every conductor-only handler MUST take this extractor.
pub struct RequireConductor(pub Session);

impl FromRequestParts<AppState> for RequireConductor {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        let AuthenticatedSession(session) = AuthenticatedSession::from_request_parts(parts, state).await?;
        if session.role != Role::Conductor || session.mode != Role::Conductor {
            return Err(ApiError::forbidden());
        }
        Ok(RequireConductor(session))
    }
}

/// Finds a key that starts with `$` or contains `.` anywhere in the document.
pub fn has_forbidden_key(value: &Value) -> bool {
    match value {
        Value::Object(map) => map
            .iter()
            .any(|(key, inner)| key.starts_with('$') || key.contains('.') || has_forbidden_key(inner)),
        Value::Array(items) => items.iter().any(has_forbidden_key),
        _ => false,
    }
}

/// Parses a typed JSON body. It rejects invalid JSON, keys that start with `$`
/// or contain `.` (NoSQL operators) and any shape the type does not accept.
pub struct JsonBody<T>(pub T);

impl<T: DeserializeOwned> FromRequest<AppState> for JsonBody<T> {
    type Rejection = ApiError;

    async fn from_request(req: Request, state: &AppState) -> Result<Self, Self::Rejection> {
        let bytes = Bytes::from_request(req, state).await.map_err(|rejection| {
            if rejection.status() == StatusCode::PAYLOAD_TOO_LARGE {
                ApiError::payload_too_large()
            } else {
                ApiError::bad_request("Invalid request body")
            }
        })?;
        parse_json_body(&bytes).map(JsonBody)
    }
}

pub fn parse_json_body<T: DeserializeOwned>(bytes: &[u8]) -> Result<T, ApiError> {
    let value: Value =
        serde_json::from_slice(bytes).map_err(|_| ApiError::bad_request("Invalid JSON payload"))?;
    if has_forbidden_key(&value) {
        return Err(ApiError::bad_request("Invalid request body"));
    }
    serde_json::from_value(value).map_err(|_| ApiError::bad_request("Invalid request body"))
}

/// Client IP from Vercel's trusted `x-vercel-forwarded-for` header (first valid
/// IP entry), falling back to the socket peer address and then `unknown`.
/// Generic `X-Forwarded-For` is deliberately ignored: clients can spoof it.
pub struct ClientIp(pub String);

impl<S: Send + Sync> FromRequestParts<S> for ClientIp {
    type Rejection = std::convert::Infallible;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let forwarded_ip = parts
            .headers
            .get("x-vercel-forwarded-for")
            .and_then(|value| value.to_str().ok())
            .and_then(|raw| raw.split(',').next())
            .map(str::trim)
            .and_then(|first| first.parse::<std::net::IpAddr>().ok())
            .map(|ip| ip.to_string());
        let ip = forwarded_ip
            .or_else(|| {
                parts
                    .extensions
                    .get::<axum::extract::ConnectInfo<std::net::SocketAddr>>()
                    .map(|c| c.0.ip().to_string())
            })
            .unwrap_or_else(|| "unknown".to_string());
        Ok(ClientIp(ip))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde::Deserialize;
    use serde_json::json;

    #[derive(Deserialize, Debug)]
    #[serde(deny_unknown_fields)]
    struct Body {
        #[allow(dead_code)]
        title: String,
    }

    #[test]
    fn rejects_dollar_operator_in_value() {
        assert!(has_forbidden_key(&json!({"pin": {"$ne": ""}})));
        assert!(has_forbidden_key(&json!({"title": {"$gt": ""}})));
    }

    #[test]
    fn rejects_dotted_keys_and_nested_arrays() {
        assert!(has_forbidden_key(&json!({"a.b": 1})));
        assert!(has_forbidden_key(&json!({"list": [{"$where": "x"}]})));
    }

    #[test]
    fn accepts_plain_documents() {
        assert!(!has_forbidden_key(&json!({"title": "Amazing Grace", "tags": ["a", "b"]})));
    }

    #[test]
    fn typed_parse_distinguishes_invalid_json_from_invalid_shape() {
        let err = parse_json_body::<Body>(b"not json").unwrap_err();
        assert_eq!(err.body["error"], "Invalid JSON payload");
        let err = parse_json_body::<Body>(br#"{"title":{"$gt":""}}"#).unwrap_err();
        assert_eq!(err.status, StatusCode::BAD_REQUEST);
        let err = parse_json_body::<Body>(br#"{"title":"x","extra":1}"#).unwrap_err();
        assert_eq!(err.status, StatusCode::BAD_REQUEST);
        assert!(parse_json_body::<Body>(br#"{"title":"x"}"#).is_ok());
    }
}
