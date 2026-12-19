//! Wiring of the file routes. Kept apart from `AppState` so the file module
//! adds no field to `Ports` or `AppState`: the router receives it as an
//! `Extension` (see `presentation::handlers::files::routes`).

use std::sync::Arc;

use mongodb::Database;

use crate::application::clock::{Clock, SystemClock};
use crate::application::file_service::FileService;
use crate::application::file_store::{FileStore, SongFileCatalog};
use crate::infrastructure::mongo::{GridFsFileStore, MongoSongFileCatalog};

#[derive(Clone)]
pub struct FilesModule {
    pub service: Arc<FileService>,
}

impl FilesModule {
    pub fn new(store: Arc<dyn FileStore>, catalog: Arc<dyn SongFileCatalog>, clock: Arc<dyn Clock>) -> Self {
        Self { service: Arc::new(FileService::new(store, catalog, clock)) }
    }

    /// Production wiring: GridFS storage and the `songs` and `presentations` collections.
    pub fn with_mongo(db: &Database) -> Self {
        Self::new(Arc::new(GridFsFileStore::new(db)), Arc::new(MongoSongFileCatalog::new(db)), Arc::new(SystemClock))
    }
}
