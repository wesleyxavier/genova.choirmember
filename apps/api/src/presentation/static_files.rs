use std::path::Path;

use axum::body::Body;
use axum::http::{Request, StatusCode};
use axum::response::{IntoResponse, Response};
use tower::util::ServiceExt;
use tower::service_fn;
use tower_http::services::{ServeDir, ServeFile};

use super::error::ApiError;

/// A path with a file extension or under `/assets` is a real file request.
/// When it is missing the answer is `404`, never `index.html`.
fn is_asset_path(path: &str) -> bool {
    path.starts_with("/assets/")
        || Path::new(path).extension().is_some()
}

/// Serves `dir`. Unknown routes without an extension get `index.html` with `200`
/// (SPA fallback). `.wasm` is served as `application/wasm`.
pub fn spa_service(dir: &Path) -> impl tower::Service<
    Request<Body>,
    Response = Response,
    Error = std::convert::Infallible,
    Future = impl Send,
> + Clone {
    let index = ServeFile::new(dir.join("index.html"));
    let fallback = service_fn(move |request: Request<Body>| {
        let index = index.clone();
        async move {
            if is_asset_path(request.uri().path()) {
                return Ok::<_, std::convert::Infallible>(
                    (StatusCode::NOT_FOUND, "Not found").into_response(),
                );
            }
            let response = index.oneshot(request).await.unwrap_or_else(|never| match never {});
            Ok(response.map(Body::new))
        }
    });
    let serve_dir = ServeDir::new(dir).fallback(fallback);
    service_fn(move |request: Request<Body>| {
        let serve_dir = serve_dir.clone();
        async move {
            let response = serve_dir.oneshot(request).await.unwrap_or_else(|never| match never {});
            Ok::<_, std::convert::Infallible>(response.map(Body::new))
        }
    })
}

pub fn api_not_found_response() -> Response {
    ApiError::not_found().into_response()
}
