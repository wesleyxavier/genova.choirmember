use std::sync::Arc;

use api::application::catalog::ports::MemberRepository;
use api::application::clock::SystemClock;
use api::application::maintenance_service::MaintenanceService;
use api::application::ports::SocialAuthKeepalive;
use api::application::social_auth_service::SocialAuthService;
use api::config::{CatalogStoreKind, Config};
use api::di::data::DataServices;
use api::di::files::FilesModule;
use api::di::AppState;
use api::domain::catalog::DEFAULT_CHOIR_ID;
use api::infrastructure::appwrite::{AppwriteKeepaliveClient, AppwriteSocialAuthVerifier};
use api::infrastructure::memory_members::InMemoryMemberRepository;
use api::infrastructure::mongo::{self, MongoMemberRepository, MongoSessionRepository};
use api::infrastructure::postgres::{
    self, PgCronRunRepository, PgMemberRepository, PgSongFileCatalog, PgSongRepository,
};
use api::presentation::catalog_routes::catalog_routes;
use api::presentation::handlers::cron::{self, CronModule};
use api::presentation::handlers::files as file_routes;
use api::presentation::router::build_router_with;
use axum::Router;
use tower::ServiceBuilder;
use vercel_runtime::axum::VercelLayer;
use vercel_runtime::{run, Error};

fn build_social_auth(
    config: &Config,
    state: &AppState,
    members: Arc<dyn MemberRepository>,
) -> Option<Arc<SocialAuthService>> {
    let aw = config.appwrite.as_ref()?;
    let verifier = Arc::new(AppwriteSocialAuthVerifier::new(
        aw.endpoint.clone(),
        aw.project_id.clone(),
        aw.verify_timeout_secs,
    ));
    Some(Arc::new(SocialAuthService::new(
        verifier,
        members,
        state.sessions.clone(),
        Arc::new(SystemClock),
        DEFAULT_CHOIR_ID.to_string(),
        config.regente_email.clone(),
    )))
}

fn build_keepalive(config: &Config) -> Option<Arc<dyn SocialAuthKeepalive>> {
    let aw = config.appwrite.as_ref()?;
    let api_key = aw.keepalive_api_key.as_ref()?;
    Some(Arc::new(AppwriteKeepaliveClient::new(
        aw.endpoint.clone(),
        aw.project_id.clone(),
        api_key.clone(),
        aw.verify_timeout_secs,
    )))
}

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

    let mut state = AppState::with_mongo(config.clone(), &db).await.map_err(|err| {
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
            let members: Arc<dyn MemberRepository> = Arc::new(PgMemberRepository::new(pool.clone()));
            let social_auth = build_social_auth(&config, &state, members);
            state = state.with_social_auth(social_auth);
            let catalog = catalog_routes(
                &state,
                DataServices::with_postgres(&pool, file_store.clone(), config.regente_email.clone()),
            );
            let files = file_routes::routes(&state, FilesModule::with_postgres(file_store.clone(), &pool));
            let cron_service = Arc::new(
                MaintenanceService::new(
                    Arc::new(PgCronRunRepository::new(pool.clone())),
                    Arc::new(MongoSessionRepository::new(&db)),
                    Arc::new(PgSongRepository::new(pool.clone())),
                    Arc::new(PgSongFileCatalog::new(pool)),
                    file_store,
                    Arc::new(SystemClock),
                )
                .with_keepalive(build_keepalive(&config)),
            );
            extra = extra.merge(catalog).merge(files).merge(cron::routes(CronModule { service: cron_service }));
        }
        CatalogStoreKind::Mongo => {
            let members: Arc<dyn MemberRepository> = Arc::new(MongoMemberRepository::new(&db));
            let social_auth = build_social_auth(&config, &state, members);
            state = state.with_social_auth(social_auth);
            let catalog = catalog_routes(
                &state,
                DataServices::with_mongo(&db, config.regente_email.clone()),
            );
            let files = file_routes::routes(&state, FilesModule::with_mongo(file_store, &db));
            extra = extra.merge(catalog).merge(files);
        }
        CatalogStoreKind::Memory => {
            let members: Arc<dyn MemberRepository> = Arc::new(InMemoryMemberRepository::default());
            let social_auth = build_social_auth(&config, &state, members);
            state = state.with_social_auth(social_auth);
            let catalog = catalog_routes(
                &state,
                DataServices::in_memory(config.regente_email.clone()),
            );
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
