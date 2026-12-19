use axum::body::{to_bytes, Body};
use axum::extract::{Request, State};
use axum::http::{header, HeaderValue, StatusCode};
use axum::middleware::{self, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::MethodRouter;

use crate::di::AppState;
use crate::domain::idempotency::{is_valid_key, BeginOutcome, IdempotencyScope, StoredResponse};
use crate::presentation::cookies::{read_cookie, SESSION_COOKIE};
use crate::presentation::error::ApiError;

pub const IDEMPOTENCY_HEADER: &str = "idempotency-key";
/// Largest request or response body the middleware buffers.
pub const MAX_BUFFERED_BODY: usize = 16 * 1024 * 1024;

/// Applies the middleware to a `POST` route that creates data.
pub fn idempotent(route: MethodRouter<AppState>, state: AppState) -> MethodRouter<AppState> {
    route.route_layer(middleware::from_fn_with_state(state, idempotency))
}

/// With an `Idempotency-Key` header: runs the handler once per
/// `(user, route, key)`, stores the success response for 24 h and replays it.
/// Same key with another body gives `422`. A concurrent duplicate gives `409`.
/// Without the header the request passes through untouched.
pub async fn idempotency(State(state): State<AppState>, request: Request, next: Next) -> Response {
    let Some(raw_key) = request.headers().get(IDEMPOTENCY_HEADER) else {
        return next.run(request).await;
    };
    let key = match raw_key.to_str() {
        Ok(k) if is_valid_key(k) => k.to_string(),
        _ => return ApiError::bad_request("Invalid Idempotency-Key").into_response(),
    };

    // The handler owns authentication: without a session just let it answer 401.
    let Some(raw_id) = read_cookie(request.headers(), SESSION_COOKIE) else {
        return next.run(request).await;
    };
    let Ok(session) = state.sessions.authenticate(&raw_id).await else {
        return next.run(request).await;
    };

    let scope = IdempotencyScope {
        user_id: session.email,
        route: format!("{} {}", request.method(), request.uri().path()),
        key,
    };

    let (parts, body) = request.into_parts();
    let Ok(bytes) = to_bytes(body, MAX_BUFFERED_BODY).await else {
        return ApiError::payload_too_large().into_response();
    };

    match state.idempotency.begin(&scope, &bytes).await {
        Err(e) => ApiError::from(e).into_response(),
        Ok(BeginOutcome::BodyMismatch) => {
            ApiError::new(StatusCode::UNPROCESSABLE_ENTITY, "Idempotency-Key was used with a different request body")
                .into_response()
        }
        Ok(BeginOutcome::InProgress) => {
            ApiError::new(StatusCode::CONFLICT, "A request with this Idempotency-Key is still in progress")
                .into_response()
        }
        Ok(BeginOutcome::Replay(stored)) => replay(stored),
        Ok(BeginOutcome::Started) => {
            let response = next.run(Request::from_parts(parts, Body::from(bytes))).await;
            finish(&state, &scope, response).await
        }
    }
}

fn replay(stored: StoredResponse) -> Response {
    let status = StatusCode::from_u16(stored.status).unwrap_or(StatusCode::OK);
    let mut response = (status, Body::from(stored.body)).into_response();
    if let Some(content_type) = stored.content_type.and_then(|v| HeaderValue::from_str(&v).ok()) {
        response.headers_mut().insert(header::CONTENT_TYPE, content_type);
    }
    response
        .headers_mut()
        .insert("idempotent-replay", HeaderValue::from_static("true"));
    response
}

/// Stores a success response. Any other outcome releases the key so the
/// client can retry.
async fn finish(state: &AppState, scope: &IdempotencyScope, response: Response) -> Response {
    if !response.status().is_success() {
        if let Err(e) = state.idempotency.release(scope).await {
            tracing::error!(cause = %e, "failed to release idempotency key");
        }
        return response;
    }
    let (parts, body) = response.into_parts();
    let Ok(bytes) = to_bytes(body, MAX_BUFFERED_BODY).await else {
        let _ = state.idempotency.release(scope).await;
        return ApiError::new(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error").into_response();
    };
    let stored = StoredResponse {
        status: parts.status.as_u16(),
        content_type: parts
            .headers
            .get(header::CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .map(str::to_string),
        body: bytes.to_vec(),
    };
    if let Err(e) = state.idempotency.complete(scope, &stored).await {
        tracing::error!(cause = %e, "failed to store idempotent response");
    }
    Response::from_parts(parts, Body::from(bytes))
}
