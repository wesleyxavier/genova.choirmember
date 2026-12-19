use axum::extract::{Request, State};
use axum::http::{header, HeaderName, HeaderValue};
use axum::middleware::Next;
use axum::response::Response;

use crate::di::AppState;

/// `'wasm-unsafe-eval'` lets the Opus encoder instantiate its WebAssembly module.
pub fn content_security_policy(extra_connect_origins: &[String]) -> String {
    let mut connect = String::from("'self'");
    for origin in extra_connect_origins {
        connect.push(' ');
        connect.push_str(origin);
    }
    format!(
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; \
         img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src {connect}; \
         worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    )
}

fn set_if_absent(response: &mut Response, name: HeaderName, value: &str) {
    if !response.headers().contains_key(&name) {
        if let Ok(value) = HeaderValue::from_str(value) {
            response.headers_mut().insert(name, value);
        }
    }
}

pub async fn security_headers(State(state): State<AppState>, request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;
    set_if_absent(&mut response, header::X_CONTENT_TYPE_OPTIONS, "nosniff");
    set_if_absent(&mut response, header::X_FRAME_OPTIONS, "DENY");
    set_if_absent(&mut response, header::REFERRER_POLICY, "strict-origin-when-cross-origin");
    set_if_absent(
        &mut response,
        header::CONTENT_SECURITY_POLICY,
        &content_security_policy(&state.config.cors_allowed_origins),
    );
    if state.config.is_https() {
        set_if_absent(&mut response, header::STRICT_TRANSPORT_SECURITY, "max-age=31536000; includeSubDomains");
    }
    response
}
