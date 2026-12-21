//! Composition of the catalog use cases (choir, notices, presentations, songs,
//! storage usage and trash purge).

use std::sync::Arc;

use mongodb::Database;
use sqlx::PgPool;

use crate::application::catalog::choir_service::ChoirService;
use crate::application::catalog::notice_service::NoticeService;
use crate::application::catalog::ports::{
    ChoirRepository, NoticeRepository, PresentationRepository, SongRepository, StoredFiles,
};
use crate::application::catalog::presentation_service::PresentationService;
use crate::application::catalog::song_service::SongService;
use crate::application::catalog::storage_service::{StorageLimits, StorageService};
use crate::application::clock::{Clock, SystemClock};
use crate::application::file_store::FileStore;
use crate::infrastructure::memory_catalog::{
    InMemoryChoirRepository, InMemoryFileStore as InMemoryCatalogFiles, InMemoryNoticeRepository,
    InMemoryPresentationRepository, InMemorySongRepository,
};
use crate::infrastructure::mongo::{
    MongoChoirRepository, MongoNoticeRepository, MongoPresentationRepository, MongoSongRepository,
    MongoStoredFiles,
};
use crate::infrastructure::postgres::{
    PgChoirRepository, PgNoticeRepository, PgPresentationRepository, PgSongRepository,
    PgStoredFiles,
};

/// Implementations of the catalog ports. Tests inject in-memory fakes here.
pub struct DataPorts {
    pub choirs: Arc<dyn ChoirRepository>,
    pub notices: Arc<dyn NoticeRepository>,
    pub presentations: Arc<dyn PresentationRepository>,
    pub songs: Arc<dyn SongRepository>,
    pub files: Arc<dyn StoredFiles>,
    pub clock: Arc<dyn Clock>,
    pub limits: StorageLimits,
}

pub struct DataServices {
    pub choirs: ChoirService,
    pub notices: NoticeService,
    pub presentations: PresentationService,
    pub songs: SongService,
    pub storage: StorageService,
}

impl DataServices {
    pub fn new(ports: DataPorts) -> Arc<Self> {
        Arc::new(Self {
            choirs: ChoirService::new(ports.choirs, ports.songs.clone()),
            notices: NoticeService::new(ports.notices, ports.clock.clone()),
            presentations: PresentationService::new(
                ports.presentations.clone(),
                ports.songs.clone(),
                ports.clock.clone(),
            ),
            songs: SongService::new(ports.songs.clone(), ports.presentations, ports.clock.clone()),
            storage: StorageService::new(ports.songs, ports.files, ports.clock, ports.limits),
        })
    }

    /// Production wiring on top of PostgreSQL catalog + Blob `FileStore`.
    pub fn with_postgres(pool: &PgPool, store: Arc<dyn FileStore>) -> Arc<Self> {
        Self::new(DataPorts {
            choirs: Arc::new(PgChoirRepository::new(pool.clone())),
            notices: Arc::new(PgNoticeRepository::new(pool.clone())),
            presentations: Arc::new(PgPresentationRepository::new(pool.clone())),
            songs: Arc::new(PgSongRepository::new(pool.clone())),
            files: Arc::new(PgStoredFiles::new(pool.clone(), store)),
            clock: Arc::new(SystemClock),
            limits: StorageLimits::from_env(),
        })
    }

    /// Legacy MongoDB wiring (kept for `CATALOG_STORE=mongo`).
    pub fn with_mongo(db: &Database) -> Arc<Self> {
        Self::new(DataPorts {
            choirs: Arc::new(MongoChoirRepository::new(db)),
            notices: Arc::new(MongoNoticeRepository::new(db)),
            presentations: Arc::new(MongoPresentationRepository::new(db)),
            songs: Arc::new(MongoSongRepository::new(db)),
            files: Arc::new(MongoStoredFiles::new(db)),
            clock: Arc::new(SystemClock),
            limits: StorageLimits::from_env(),
        })
    }

    /// Ephemeral in-memory wiring (`CATALOG_STORE=memory`).
    pub fn in_memory() -> Arc<Self> {
        Self::new(DataPorts {
            choirs: Arc::new(InMemoryChoirRepository::default()),
            notices: Arc::new(InMemoryNoticeRepository::default()),
            presentations: Arc::new(InMemoryPresentationRepository::default()),
            songs: Arc::new(InMemorySongRepository::default()),
            files: Arc::new(InMemoryCatalogFiles::default()),
            clock: Arc::new(SystemClock),
            limits: StorageLimits::from_env(),
        })
    }
}
