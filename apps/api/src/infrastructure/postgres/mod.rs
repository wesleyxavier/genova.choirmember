//! PostgreSQL implementations of the catalog, file-catalog and cron ports.
//! Uses runtime `sqlx::query` (no offline query macros) so builds succeed without
//! a live database, and keeps a small pool suitable for serverless instances.

mod catalog;
mod cron_runs;
mod member_repository;
mod song_file_catalog;
mod stored_files;

use std::time::Duration;

use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use sqlx::PgPool;
use std::str::FromStr;

use crate::application::error::RepositoryError;

pub use catalog::{
    PgChoirRepository, PgNoticeRepository, PgPresentationRepository, PgSongRepository,
};
pub use cron_runs::PgCronRunRepository;
pub use member_repository::PgMemberRepository;
pub use song_file_catalog::PgSongFileCatalog;
pub use stored_files::PgStoredFiles;

pub const DEFAULT_MAX_CONNECTIONS: u32 = 2;
pub const DEFAULT_ACQUIRE_TIMEOUT: Duration = Duration::from_secs(5);

/// Connects to PostgreSQL (Supabase Session Pooler port 5432 or local Postgres).
/// Statement cache is sized conservatively and pool max is 2 for Vercel serverless.
pub async fn connect(database_url: &str) -> Result<PgPool, RepositoryError> {
    let options = PgConnectOptions::from_str(database_url)
        .map_err(|_| RepositoryError::new("invalid DATABASE_URL"))?;
    PgPoolOptions::new()
        .max_connections(DEFAULT_MAX_CONNECTIONS)
        .acquire_timeout(DEFAULT_ACQUIRE_TIMEOUT)
        .connect_with(options)
        .await
        .map_err(map_err)
}

/// Runs embedded SQLx migrations in `apps/api/migrations/`.
pub async fn run_migrations(pool: &PgPool) -> Result<(), RepositoryError> {
    sqlx::migrate!("./migrations").run(pool).await.map_err(|e| RepositoryError::new(e.to_string()))
}

pub(crate) fn map_err(err: sqlx::Error) -> RepositoryError {
    RepositoryError::new(err.to_string())
}
