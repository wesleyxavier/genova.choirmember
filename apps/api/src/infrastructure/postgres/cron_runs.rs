//! PostgreSQL persistence of `cron_runs` for Route A heartbeat.

use async_trait::async_trait;
use sqlx::{PgPool, Row};

use super::map_err;
use crate::application::error::RepoResult;
use crate::application::maintenance_service::CronRunRepository;

pub struct PgCronRunRepository {
    pool: PgPool,
}

impl PgCronRunRepository {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl CronRunRepository for PgCronRunRepository {
    async fn record_run(&self, job_name: &str, run_at_iso: &str) -> RepoResult<()> {
        sqlx::query(
            "INSERT INTO cron_runs (job_name, last_run_at)
             VALUES ($1, $2)
             ON CONFLICT (job_name) DO UPDATE SET last_run_at = EXCLUDED.last_run_at",
        )
        .bind(job_name)
        .bind(run_at_iso)
        .execute(&self.pool)
        .await
        .map_err(map_err)?;
        Ok(())
    }

    async fn last_run(&self, job_name: &str) -> RepoResult<Option<String>> {
        let row = sqlx::query("SELECT last_run_at FROM cron_runs WHERE job_name = $1")
            .bind(job_name)
            .fetch_optional(&self.pool)
            .await
            .map_err(map_err)?;
        row.map(|r| r.try_get("last_run_at").map_err(map_err)).transpose()
    }
}
