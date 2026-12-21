use std::sync::Arc;

use api::application::clock::SystemClock;
use api::application::maintenance_service::MaintenanceService;
use api::config::{CatalogStoreKind, Config};
use api::di::data::DataServices;
use api::di::files::FilesModule;
use api::di::AppState;
use api::infrastructure::mongo::{self, MongoSessionRepository};
use api::infrastructure::postgres::{
    self, PgCronRunRepository, PgSongFileCatalog, PgSongRepository,
};
use api::presentation::catalog_routes::catalog_routes;
use api::presentation::handlers::cron::{self, CronModule};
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

    let file_store = FilesModule::build_store(&config).map_err(|err| {
        eprintln!("file store configuration error: {err}");
        Error::from(format!("file store configuration error: {err}"))
    })?;

    let db = mongo::connect(&config.mongodb_uri).await.map_err(|err| {
        eprintln!("could not connect to MongoDB: {err}");
        Error::from("could not connect to MongoDB")
    })?;

    let state = AppState::with_mongo(config.clone(), &db).await.map_err(|err| {
        eprintln!("could not prepare MongoDB indexes: {err}");
        Error::from("could not prepare MongoDB indexes")
    })?;

    let mut extra = Router::new();
    match config.catalog_store {
        CatalogStoreKind::Postgres => {
            let database_url = config.database_url.as_deref().expect("validated in Config::from_env");
            let pool = postgres::connect(database_url).await.map_err(|err| {
                eprintln!("could not connect to PostgreSQL: {err}");
                Error::from("could not connect to PostgreSQL")
            })?;
            postgres::run_migrations(&pool).await.map_err(|err| {
                eprintln!("could not run PostgreSQL migrations: {err}");
                Error::from("could not run PostgreSQL migrations")
            })?;
            let catalog = catalog_routes(&state, DataServices::with_postgres(&pool, file_store.clone()));
            let files = file_routes::routes(&state, FilesModule::with_postgres(file_store.clone(), &pool));
            let cron_service = Arc::new(MaintenanceService::new(
                Arc::new(PgCronRunRepository::new(pool.clone())),
                Arc::new(MongoSessionRepository::new(&db)),
                Arc::new(PgSongRepository::new(pool.clone())),
                Arc::new(PgSongFileCatalog::new(pool)),
                file_store,
                Arc::new(SystemClock),
            ));
            extra = extra.merge(catalog).merge(files).merge(cron::routes(CronModule { service: cron_service }));
        }
        CatalogStoreKind::Mongo => {
            let catalog = catalog_routes(&state, DataServices::with_mongo(&db));
            let files = file_routes::routes(&state, FilesModule::with_mongo(file_store, &db));
            extra = extra.merge(catalog).merge(files);
        }
        CatalogStoreKind::Memory => {
            let catalog = catalog_routes(&state, DataServices::in_memory());
            let files = file_routes::routes(&state, FilesModule::in_memory(file_store));
            extra = extra.merge(catalog).merge(files);
        }
    }

    let app = build_router_with(state, extra);
    let service = ServiceBuilder::new()
        .layer(VercelLayer::new())
        .service(app);

    run(service).await
}
