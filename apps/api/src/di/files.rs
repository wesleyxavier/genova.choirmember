//! Wiring of the direct-to-Blob file routes and `FileStore` selection.

use std::sync::Arc;

use mongodb::Database;
use sqlx::PgPool;

use crate::application::clock::{Clock, SystemClock};
use crate::application::file_service::FileService;
use crate::application::file_store::{FileStore, SongFileCatalog};
use crate::config::{Config, FileStoreKind};
use crate::infrastructure::blob::{BlobConfig, BlobFileStore};
use crate::infrastructure::memory_files::{InMemoryFileStore, InMemorySongFileCatalog};
use crate::infrastructure::mongo::MongoSongFileCatalog;
use crate::infrastructure::postgres::PgSongFileCatalog;

#[derive(Clone)]
pub struct FilesModule {
    pub service: Arc<FileService>,
}

impl FilesModule {
    pub fn new(
        store: Arc<dyn FileStore>,
        catalog: Arc<dyn SongFileCatalog>,
        clock: Arc<dyn Clock>,
    ) -> Self {
        Self { service: Arc::new(FileService::new(store, catalog, clock)) }
    }

    /// Builds the configured `FileStore` (`blob`, `local` emulator or `memory`).
    pub fn build_store(config: &Config) -> Result<Arc<dyn FileStore>, String> {
        match config.file_store {
            FileStoreKind::Blob => {
                let token = config
                    .blob_read_write_token
                    .clone()
                    .ok_or_else(|| "BLOB_READ_WRITE_TOKEN is required when FILE_STORE=blob".to_string())?;
                let blob_cfg = BlobConfig::vercel(token, config.blob_store_id.clone())?;
                let store = BlobFileStore::new(blob_cfg).map_err(|e| e.to_string())?;
                Ok(Arc::new(store))
            }
            FileStoreKind::Local => {
                let url = config
                    .blob_emulator_url
                    .clone()
                    .ok_or_else(|| "BLOB_EMULATOR_URL is required when FILE_STORE=local".to_string())?;
                let blob_cfg = BlobConfig::local(url, config.blob_read_write_token.clone())?;
                let store = BlobFileStore::new(blob_cfg).map_err(|e| e.to_string())?;
                Ok(Arc::new(store))
            }
            FileStoreKind::Memory => Ok(Arc::new(InMemoryFileStore::default())),
        }
    }

    pub fn with_postgres(store: Arc<dyn FileStore>, pool: &PgPool) -> Self {
        Self::new(store, Arc::new(PgSongFileCatalog::new(pool.clone())), Arc::new(SystemClock))
    }

    pub fn with_mongo(store: Arc<dyn FileStore>, db: &Database) -> Self {
        Self::new(store, Arc::new(MongoSongFileCatalog::new(db)), Arc::new(SystemClock))
    }

    pub fn in_memory(store: Arc<dyn FileStore>) -> Self {
        Self::new(store, Arc::new(InMemorySongFileCatalog::default()), Arc::new(SystemClock))
    }
}
