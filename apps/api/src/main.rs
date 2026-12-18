use std::net::SocketAddr;

use api::config::Config;
use api::di::data::DataServices;
use api::di::files::FilesModule;
use api::di::AppState;
use api::infrastructure::mongo;
use api::presentation::catalog_routes::catalog_routes;
use api::presentation::handlers::files as file_routes;
use api::presentation::router::build_router_with;
use axum::Router;

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let config = match Config::from_env() {
        Ok(config) => config,
        Err(err) => {
            eprintln!("configuration error: {err}");
            std::process::exit(1);
        }
    };

    let port = config.port;
    let db = match mongo::connect(&config.mongodb_uri).await {
        Ok(db) => db,
        Err(_) => {
            eprintln!("could not connect to MongoDB (check MONGODB_URI)");
            std::process::exit(1);
        }
    };
    let state = match AppState::with_mongo(config, &db).await {
        Ok(state) => state,
        Err(_) => {
            eprintln!("could not prepare MongoDB indexes");
            std::process::exit(1);
        }
    };

    // One `.merge(...)` block per route module (catalog, files, ...).
    let catalog = catalog_routes(&state, DataServices::with_mongo(&db));
    let files = file_routes::routes(&state, FilesModule::with_mongo(&db));
    let app = build_router_with(state, Router::new().merge(catalog).merge(files));
    let address = SocketAddr::from(([0, 0, 0, 0], port));
    let listener = tokio::net::TcpListener::bind(address).await.expect("bind port");
    tracing::info!(%address, "api listening");
    axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>())
        .await
        .expect("server error");
}
