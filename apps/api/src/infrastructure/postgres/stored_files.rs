//! `StoredFiles` backed by `FileStore` (for deletions) and `song_files` (for usage totals).

use std::sync::Arc;

use async_trait::async_trait;
use sqlx::{PgPool, Row};

use super::map_err;
use crate::application::catalog::ports::StoredFiles;
use crate::application::error::RepoResult;
use crate::application::file_store::FileStore;

pub struct PgStoredFiles {
    pool: PgPool,
    store: Arc<dyn FileStore>,
}

impl PgStoredFiles {
    pub fn new(pool: PgPool, store: Arc<dyn FileStore>) -> Self {
        Self { pool, store }
    }
}

#[async_trait]
impl StoredFiles for PgStoredFiles {
    async fn delete(&self, key: &str) -> RepoResult<()> {
        if key.is_empty() {
            return Ok(());
        }
        self.store.delete(key).await
    }

    async fn total_bytes(&self) -> RepoResult<u64> {
        let row = sqlx::query("SELECT COALESCE(SUM(size_bytes), 0)::BIGINT AS total FROM song_files")
            .fetch_one(&self.pool)
            .await
            .map_err(map_err)?;
        let total: i64 = row.try_get("total").map_err(map_err)?;
        Ok(total.max(0) as u64)
    }
}
