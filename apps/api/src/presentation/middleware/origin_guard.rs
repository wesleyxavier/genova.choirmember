use axum::extract::{Request, State};
use axum::http::{header, Method};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};

use crate::config::origin_of;
use crate::di::AppState;
use crate::presentation::error::ApiError;

fn changes_state(method: &Method) -> bool {
    matches!(*method, Method::POST | Method::PUT | Method::PATCH | Method::DELETE)
}

/// Rejects state-changing requests whose `Origin` (or `Referer`, when `Origin`
/// is absent) is not `APP_URL` or in `CORS_ALLOWED_ORIGINS`. This is the real
/// CSRF control. CORS alone is not access control.
pub async fn origin_guard(State(state): State<AppState>, request: Request, next: Next) -> Response {
    if !changes_state(request.method()) || request.uri().path().starts_with("/api/cron/") {
        return next.run(request).await;
    }
    let headers = request.headers();
    let origin = headers
        .get(header::ORIGIN)
        .and_then(|v| v.to_str().ok())
        .map(|v| v.trim().trim_end_matches('/').to_ascii_lowercase())
        .or_else(|| {
            headers
                .get(header::REFERER)
                .and_then(|v| v.to_str().ok())
                .and_then(origin_of)
        });

    let allowed = origin
        .as_deref()
        .map(|o| state.config.allowed_origins().iter().any(|a| a == o))
        .unwrap_or(false);
    if !allowed {
        return ApiError::forbidden().into_response();
    }
    next.run(request).await
}
