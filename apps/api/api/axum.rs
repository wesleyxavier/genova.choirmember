use axum::http::Uri;
use axum::routing::get;
use axum::{Json, Router};
use serde_json::json;
use tower::ServiceBuilder;
use vercel_runtime::axum::VercelLayer;
use vercel_runtime::{run, Error};

async fn probe(uri: Uri) -> Json<serde_json::Value> {
    Json(json!({
        "status": "ok",
        "runtime": "vercel_runtime",
        "path": uri.path(),
        "hasSessionSecret": std::env::var("SESSION_SECRET").is_ok_and(|v| !v.is_empty()),
        "hasMongodbUri": std::env::var("MONGODB_URI").is_ok_and(|v| !v.is_empty()),
        "hasAppUrl": std::env::var("APP_URL").is_ok_and(|v| !v.is_empty()),
    }))
}

#[tokio::main]
async fn main() -> Result<(), Error> {
    let app = Router::new()
        .route("/api/health", get(probe))
        .route("/config.json", get(probe))
        .route("/", get(probe))
        .fallback(probe);

    let service = ServiceBuilder::new()
        .layer(VercelLayer::new())
        .service(app);

    run(service).await
}
