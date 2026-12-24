//! MongoDB implementations of the ports.

mod catalog_support;
mod choir_repository;
mod idempotency_store;
mod member_repository;
mod notice_repository;
mod presentation_repository;
mod rate_limit_store;
mod session_repository;
mod song_repository;
mod stored_files;
mod song_file_catalog;

use std::time::Duration;

use mongodb::bson::DateTime as BsonDateTime;
use mongodb::options::ClientOptions;
use mongodb::{Client, Database};
use time::OffsetDateTime;

use crate::application::error::RepositoryError;

pub use choir_repository::MongoChoirRepository;
pub use idempotency_store::MongoIdempotencyStore;
pub use member_repository::MongoMemberRepository;
pub use notice_repository::MongoNoticeRepository;
pub use presentation_repository::MongoPresentationRepository;
pub use rate_limit_store::MongoRateLimitStore;
pub use session_repository::MongoSessionRepository;
pub use song_repository::MongoSongRepository;
pub use stored_files::MongoStoredFiles;
pub use song_file_catalog::MongoSongFileCatalog;

pub const SESSIONS_COLLECTION: &str = "sessions";
pub const RATE_LIMITS_COLLECTION: &str = "auth_rate_limits";
pub const IDEMPOTENCY_COLLECTION: &str = "idempotency_keys";
const DEFAULT_DATABASE: &str = "choirmember";
const MONGO_TIMEOUT: Duration = Duration::from_secs(5);

pub async fn connect(uri: &str) -> Result<Database, RepositoryError> {
    let mut options = ClientOptions::parse(uri).await.map_err(map_err)?;
    options.connect_timeout = Some(MONGO_TIMEOUT);
    options.server_selection_timeout = Some(MONGO_TIMEOUT);
    let client = Client::with_options(options).map_err(map_err)?;
    let name = client
        .default_database()
        .map(|db| db.name().to_string())
        .unwrap_or_else(|| DEFAULT_DATABASE.to_string());
    Ok(client.database(&name))
}

/// Creates the indexes owned by this crate. Safe to run on every start.
pub async fn ensure_indexes(db: &Database) -> Result<(), RepositoryError> {
    session_repository::ensure_indexes(db).await?;
    rate_limit_store::ensure_indexes(db).await?;
    idempotency_store::ensure_indexes(db).await?;
    catalog_support::ensure_indexes(db).await?;
    member_repository::ensure_indexes(db).await?;
    Ok(())
}

pub(crate) fn map_err(err: mongodb::error::Error) -> RepositoryError {
    RepositoryError::new(err.to_string())
}

pub(crate) fn is_duplicate_key(err: &mongodb::error::Error) -> bool {
    use mongodb::error::{ErrorKind, WriteFailure};
    match err.kind.as_ref() {
        ErrorKind::Write(WriteFailure::WriteError(e)) => e.code == 11000,
        ErrorKind::InsertMany(e) => e
            .write_errors
            .as_ref()
            .map(|errs| errs.iter().any(|w| w.code == 11000))
            .unwrap_or(false),
        _ => false,
    }
}

pub(crate) fn to_bson(value: OffsetDateTime) -> BsonDateTime {
    BsonDateTime::from_millis((value.unix_timestamp_nanos() / 1_000_000) as i64)
}

pub(crate) fn from_bson(value: BsonDateTime) -> OffsetDateTime {
    OffsetDateTime::from_unix_timestamp_nanos(value.timestamp_millis() as i128 * 1_000_000)
        .unwrap_or(OffsetDateTime::UNIX_EPOCH)
}
