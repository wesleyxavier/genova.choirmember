use api::config::Config;
use api::di::data::DataServices;
use api::di::files::FilesModule;
use api::di::AppState;
use api::infrastructure::mongo;
use api::presentation::catalog_routes::catalog_routes;
use api::presentation::handlers::files as file_routes;
use api::presentation::router::build_router_with;
use axum::Router;
use tower::ServiceBuilder;
use vercel_runtime::axum::VercelLayer;
use vercel_runtime::{run, Error};

#[tokio::main]
async fn main() -> Result<(), Error> {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();

    let config = Config::from_env().map_err(|err| {
        eprintln!("configuration error: {err}");
        Error::from(format!("configuration error: {err}"))
    })?;

    let db = mongo::connect(&config.mongodb_uri).await.map_err(|err| {
        eprintln!("could not connect to MongoDB: {err}");
        Error::from("could not connect to MongoDB")
    })?;

    let state = AppState::with_mongo(config, &db).await.map_err(|err| {
        eprintln!("could not prepare MongoDB indexes: {err}");
        Error::from("could not prepare MongoDB indexes")
    })?;

    let catalog = catalog_routes(&state, DataServices::with_mongo(&db));
    let files = file_routes::routes(&state, FilesModule::with_mongo(&db));
    let app = build_router_with(state, Router::new().merge(catalog).merge(files));
    let service = ServiceBuilder::new()
        .layer(VercelLayer::new())
        .service(app);

    run(service).await
}
