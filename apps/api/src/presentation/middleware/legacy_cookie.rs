use axum::extract::{Request, State};
use axum::http::header;
use axum::middleware::Next;
use axum::response::Response;

use crate::di::AppState;
use crate::presentation::cookies::{expire_cookie, read_cookie, LEGACY_COOKIE};

/// Cutover: the old `iron-session` cookie is never accepted. When a client
/// still sends it, every response expires it.
pub async fn expire_legacy_cookie(State(state): State<AppState>, request: Request, next: Next) -> Response {
    let has_legacy = read_cookie(request.headers(), LEGACY_COOKIE).is_some();
    let mut response = next.run(request).await;
    if has_legacy {
        if let Ok(value) = expire_cookie(LEGACY_COOKIE, state.config.is_https()).parse() {
            response.headers_mut().append(header::SET_COOKIE, value);
        }
    }
    response
}
