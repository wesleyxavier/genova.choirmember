//! Scheduled maintenance routes:
//! - `POST /api/cron/heartbeat` (Route A)
//! - `POST /api/cron/cleanup` (Route B)
//!
//! Protected by `Authorization: Bearer <CRON_SECRET>` compared in constant time
//! using `subtle::ConstantTimeEq`. Session cookies are ignored. Exempt from
//! `origin_guard` because `pg_net` does not send a browser `Origin` header.

use std::sync::Arc;

use axum::extract::{Extension, State};
use axum::http::{header, HeaderMap, StatusCode};
use axum::routing::post;
use axum::{Json, Router};
use serde_json::{json, Value};
use subtle::ConstantTimeEq;

use crate::application::maintenance_service::MaintenanceService;
use crate::di::AppState;
use crate::presentation::error::ApiError;

#[derive(Clone)]
pub struct CronModule {
    pub service: Arc<MaintenanceService>,
}

pub fn routes(cron: CronModule) -> Router<AppState> {
    Router::new()
        .route("/api/cron/heartbeat", post(heartbeat))
        .route("/api/cron/cleanup", post(cleanup))
        .layer(Extension(cron))
}

/// Constant-time bearer check. Returns `503` when `CRON_SECRET` is unset and
/// `401` when header is absent, malformed or mismatched.
pub fn verify_cron_bearer(expected: Option<&str>, headers: &HeaderMap) -> Result<(), ApiError> {
    let Some(expected) = expected.map(str::trim).filter(|s| !s.is_empty()) else {
        return Err(ApiError::new(
            StatusCode::SERVICE_UNAVAILABLE,
            "CRON_SECRET is not configured",
        ));
    };
    let Some(raw) = headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()) else {
        return Err(ApiError::unauthorized());
    };
    let Some(provided) = raw.strip_prefix("Bearer ").map(str::trim) else {
        return Err(ApiError::unauthorized());
    };
    let expected_bytes = expected.as_bytes();
    let provided_bytes = provided.as_bytes();
    if expected_bytes.len() != provided_bytes.len() {
        return Err(ApiError::unauthorized());
    }
    if bool::from(expected_bytes.ct_eq(provided_bytes)) {
        Ok(())
    } else {
        Err(ApiError::unauthorized())
    }
}

async fn heartbeat(
    State(state): State<AppState>,
    Extension(cron): Extension<CronModule>,
    headers: HeaderMap,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    verify_cron_bearer(state.config.cron_secret.as_deref(), &headers)?;
    let report = cron
        .service
        .heartbeat()
        .await
        .map_err(|e| ApiError::new(StatusCode::SERVICE_UNAVAILABLE, &format!("database unavailable: {e}")))?;
    Ok((
        StatusCode::OK,
        Json(json!({
            "lastRunAt": report.last_run_at,
            "appwritePing": { "status": report.appwrite_ping.as_str() },
        })),
    ))
}

async fn cleanup(
    State(state): State<AppState>,
    Extension(cron): Extension<CronModule>,
    headers: HeaderMap,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    verify_cron_bearer(state.config.cron_secret.as_deref(), &headers)?;
    let report = cron.service.cleanup().await;
    let status = if report.has_partial_errors() {
        StatusCode::MULTI_STATUS
    } else {
        StatusCode::OK
    };
    Ok((status, Json(serde_json::to_value(report).unwrap_or_else(|_| json!({})))))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    fn headers_with(val: &str) -> HeaderMap {
        let mut h = HeaderMap::new();
        h.insert(header::AUTHORIZATION, HeaderValue::from_str(val).unwrap());
        h
    }

    #[test]
    fn missing_secret_returns_503() {
        let err = verify_cron_bearer(None, &headers_with("Bearer abc")).unwrap_err();
        assert_eq!(err.status, StatusCode::SERVICE_UNAVAILABLE);
    }

    #[test]
    fn wrong_or_missing_bearer_returns_401() {
        assert_eq!(verify_cron_bearer(Some("secret"), &HeaderMap::new()).unwrap_err().status, StatusCode::UNAUTHORIZED);
        assert_eq!(verify_cron_bearer(Some("secret"), &headers_with("Bearer wrong")).unwrap_err().status, StatusCode::UNAUTHORIZED);
        assert_eq!(verify_cron_bearer(Some("secret"), &headers_with("Bearer sec")).unwrap_err().status, StatusCode::UNAUTHORIZED);
        assert_eq!(verify_cron_bearer(Some("secret"), &headers_with("Basic secret")).unwrap_err().status, StatusCode::UNAUTHORIZED);
    }

    #[test]
    fn matching_bearer_succeeds() {
        assert!(verify_cron_bearer(Some("my-secret-123"), &headers_with("Bearer my-secret-123")).is_ok());
    }
}
