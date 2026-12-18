use axum::extract::{DefaultBodyLimit, Request};
use axum::http::{header, HeaderName, HeaderValue, Method};
use axum::middleware::from_fn_with_state;
use axum::routing::{get, post};
use axum::Router;
use tower::util::ServiceExt;
use tower::ServiceBuilder;
use tower_http::cors::{AllowOrigin, CorsLayer};

use super::handlers::{auth, system};
use super::middleware::legacy_cookie::expire_legacy_cookie;
use super::middleware::origin_guard::origin_guard;
use super::middleware::security_headers::security_headers;
use super::static_files::{api_not_found_response, spa_service};
use crate::di::AppState;

/// Default body limit for JSON routes. Upload routes override it with
/// [`upload_body_limit`].
pub const JSON_BODY_LIMIT: usize = 1024 * 1024;
/// PDF limit is 10 MB. The extra room covers the multipart envelope.
pub const UPLOAD_BODY_LIMIT: usize = 10 * 1024 * 1024 + 64 * 1024;

pub fn upload_body_limit() -> DefaultBodyLimit {
    DefaultBodyLimit::max(UPLOAD_BODY_LIMIT)
}

fn is_api_path(path: &str) -> bool {
    path == "/api" || path.starts_with("/api/")
}

/// `None` when the allowlist is empty: then no CORS header is ever sent.
fn cors_layer(state: &AppState) -> Option<CorsLayer> {
    let origins: Vec<HeaderValue> = state
        .config
        .cors_allowed_origins
        .iter()
        .filter_map(|o| HeaderValue::from_str(o).ok())
        .collect();
    if origins.is_empty() {
        return None;
    }
    Some(CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_credentials(true)
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::PATCH, Method::DELETE, Method::OPTIONS])
        .allow_headers([header::CONTENT_TYPE, HeaderName::from_static("idempotency-key")]))
}

/// Builds the single server: `/api/*`, `/config.json` and the SPA.
pub fn build_router(state: AppState) -> Router {
    build_router_with(state, Router::new())
}

/// Same as [`build_router`], merging more `/api` routes (data, files, ...).
pub fn build_router_with(state: AppState, extra_api: Router<AppState>) -> Router {
    let static_service = spa_service(&state.config.static_dir);

    let fallback = move |request: Request| {
        let static_service = static_service.clone();
        async move {
            if is_api_path(request.uri().path()) {
                return api_not_found_response();
            }
            static_service.oneshot(request).await.unwrap_or_else(|never| match never {})
        }
    };

    Router::new()
        .route("/api/health", get(system::health))
        .route("/api/auth/login", post(auth::login))
        .route("/api/auth/session", get(auth::session))
        .route("/api/auth/mode", get(auth::get_mode).post(auth::set_mode))
        .route("/api/auth/logout", post(auth::logout))
        .merge(extra_api)
        .route("/config.json", get(system::runtime_config))
        .layer(DefaultBodyLimit::max(JSON_BODY_LIMIT))
        .fallback(fallback)
        .layer(from_fn_with_state(state.clone(), expire_legacy_cookie))
        .layer(from_fn_with_state(state.clone(), origin_guard))
        .layer(ServiceBuilder::new().option_layer(cors_layer(&state)))
        .layer(from_fn_with_state(state.clone(), security_headers))
        .with_state(state)
}
