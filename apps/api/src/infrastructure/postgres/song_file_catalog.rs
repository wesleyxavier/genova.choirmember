//! PostgreSQL implementation of `SongFileCatalog` (including `pending_uploads`).

use async_trait::async_trait;
use serde_json::Value;
use sqlx::{PgPool, Row};

use super::catalog::PgSongRepository;
use super::map_err;
use crate::application::catalog::ports::SongRepository;
use crate::application::error::RepoResult;
use crate::application::file_store::{
    AttachResult, NewSongFile, PendingUpload, SongFileCatalog, SongFileRef,
};
use crate::domain::files::{PresentationAccessView, ReplaceMode, SongAccessView};

pub struct PgSongFileCatalog {
    pool: PgPool,
    songs: PgSongRepository,
}

impl PgSongFileCatalog {
    pub fn new(pool: PgPool) -> Self {
        let songs = PgSongRepository::new(pool.clone());
        Self { pool, songs }
    }

    async fn song_json(&self, song_id: &str) -> RepoResult<Option<Value>> {
        let song = self.songs.find_by_id(song_id).await?;
        Ok(song.and_then(|s| serde_json::to_value(s).ok()))
    }
}

fn song_access_from_row(row: &sqlx::postgres::PgRow) -> RepoResult<SongAccessView> {
    Ok(SongAccessView {
        id: row.try_get("id").map_err(map_err)?,
        choir_id: row.try_get("choir_id").map_err(map_err)?,
        presentation_id: row.try_get("presentation_id").map_err(map_err)?,
        status: row.try_get("status").map_err(map_err)?,
        published: row.try_get("published").map_err(map_err)?,
        delete_at: row
            .try_get::<Option<String>, _>("delete_at")
            .map_err(map_err)?
            .filter(|v| !v.is_empty()),
        active_from: row.try_get("active_from").map_err(map_err)?,
        active_until: row.try_get("active_until").map_err(map_err)?,
    })
}

fn pending_from_row(row: &sqlx::postgres::PgRow) -> RepoResult<PendingUpload> {
    let declared_size: i64 = row.try_get("declared_size").map_err(map_err)?;
    Ok(PendingUpload {
        storage_key: row.try_get("storage_key").map_err(map_err)?,
        song_id: row.try_get("song_id").map_err(map_err)?,
        kind: row.try_get("kind").map_err(map_err)?,
        label: row.try_get("label").map_err(map_err)?,
        voice_id: row.try_get("voice_id").map_err(map_err)?,
        file_name: row.try_get("file_name").map_err(map_err)?,
        mime_type: row.try_get("mime_type").map_err(map_err)?,
        declared_size: declared_size.max(0) as u64,
        replace_mode: row.try_get("replace_mode").map_err(map_err)?,
        duration_sec: row.try_get("duration_sec").map_err(map_err)?,
        created_by: row.try_get("created_by").map_err(map_err)?,
        created_at: row.try_get("created_at").map_err(map_err)?,
        expires_at: row.try_get("expires_at").map_err(map_err)?,
    })
}

#[async_trait]
impl SongFileCatalog for PgSongFileCatalog {
    async fn find_song_by_active_file_key(&self, key: &str) -> RepoResult<Option<SongAccessView>> {
        let row = sqlx::query(
            "SELECT s.id, s.choir_id, s.presentation_id, s.status, s.published,
                    s.delete_at, s.active_from, s.active_until
             FROM songs s
             INNER JOIN song_files sf ON sf.song_id = s.id
             WHERE sf.storage_key = $1 AND sf.active = TRUE
             LIMIT 1",
        )
        .bind(key)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        row.as_ref().map(song_access_from_row).transpose()
    }

    async fn find_song_by_id(&self, song_id: &str) -> RepoResult<Option<SongAccessView>> {
        let row = sqlx::query(
            "SELECT id, choir_id, presentation_id, status, published,
                    delete_at, active_from, active_until
             FROM songs WHERE id = $1",
        )
        .bind(song_id)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        row.as_ref().map(song_access_from_row).transpose()
    }

    async fn list_presentations(&self, choir_id: &str) -> RepoResult<Vec<PresentationAccessView>> {
        let rows = sqlx::query(
            "SELECT id, choir_id, published, status, active_from, active_until
             FROM presentations WHERE choir_id = $1",
        )
        .bind(choir_id)
        .fetch_all(&self.pool)
        .await
        .map_err(map_err)?;
        let ids: Vec<String> = rows.iter().filter_map(|r| r.try_get::<String, _>("id").ok()).collect();
        let mut songs_map: std::collections::HashMap<String, Vec<String>> = std::collections::HashMap::new();
        if !ids.is_empty() {
            let link_rows = sqlx::query(
                "SELECT presentation_id, song_id FROM presentation_songs WHERE presentation_id = ANY($1)",
            )
            .bind(&ids)
            .fetch_all(&self.pool)
            .await
            .map_err(map_err)?;
            for lr in link_rows {
                let pid: String = lr.try_get("presentation_id").map_err(map_err)?;
                let sid: String = lr.try_get("song_id").map_err(map_err)?;
                songs_map.entry(pid).or_default().push(sid);
            }
        }
        rows.into_iter()
            .map(|r| {
                let id: String = r.try_get("id").map_err(map_err)?;
                Ok(PresentationAccessView {
                    song_ids: songs_map.remove(&id).unwrap_or_default(),
                    id,
                    choir_id: r.try_get("choir_id").map_err(map_err)?,
                    published: r.try_get("published").map_err(map_err)?,
                    status: r.try_get("status").map_err(map_err)?,
                    active_from: r.try_get("active_from").map_err(map_err)?,
                    active_until: r.try_get("active_until").map_err(map_err)?,
                })
            })
            .collect()
    }

    async fn attach_file(
        &self,
        song_id: &str,
        file: &NewSongFile,
        mode: ReplaceMode,
        now_iso: &str,
    ) -> RepoResult<Option<AttachResult>> {
        let mut tx = self.pool.begin().await.map_err(map_err)?;

        // Lock the song row to keep replacement and versioning atomic.
        let song_row = sqlx::query("SELECT id, delete_at FROM songs WHERE id = $1 FOR UPDATE")
            .bind(song_id)
            .fetch_optional(&mut *tx)
            .await
            .map_err(map_err)?;
        let Some(song_row) = song_row else {
            tx.rollback().await.map_err(map_err)?;
            return Ok(None);
        };

        let already = sqlx::query("SELECT 1 FROM song_files WHERE song_id = $1 AND id = $2")
            .bind(song_id)
            .bind(&file.id)
            .fetch_optional(&mut *tx)
            .await
            .map_err(map_err)?;
        if already.is_some() {
            tx.commit().await.map_err(map_err)?;
            let song = self.song_json(song_id).await?.unwrap_or(Value::Null);
            return Ok(Some(AttachResult { song, attached: false }));
        }

        let delete_at: Option<String> = song_row.try_get("delete_at").map_err(map_err)?;
        if delete_at.as_deref().is_some_and(|v| !v.is_empty()) {
            tx.rollback().await.map_err(map_err)?;
            return Ok(None);
        }

        let prev_version: i64 = match mode {
            ReplaceMode::Slot => {
                let row = sqlx::query(
                    "SELECT COALESCE(MAX(version), 0) AS max_ver
                     FROM song_files
                     WHERE song_id = $1 AND file_type = $2 AND label = $3",
                )
                .bind(song_id)
                .bind(&file.kind)
                .bind(&file.label)
                .fetch_one(&mut *tx)
                .await
                .map_err(map_err)?;
                sqlx::query(
                    "UPDATE song_files SET active = FALSE
                     WHERE song_id = $1 AND file_type = $2 AND label = $3 AND active = TRUE",
                )
                .bind(song_id)
                .bind(&file.kind)
                .bind(&file.label)
                .execute(&mut *tx)
                .await
                .map_err(map_err)?;
                row.try_get("max_ver").map_err(map_err)?
            }
            ReplaceMode::SameName => {
                let row = sqlx::query(
                    "SELECT COALESCE(MAX(version), 0) AS max_ver
                     FROM song_files
                     WHERE song_id = $1 AND file_type = $2 AND label = $3 AND file_name = $4",
                )
                .bind(song_id)
                .bind(&file.kind)
                .bind(&file.label)
                .bind(&file.file_name)
                .fetch_one(&mut *tx)
                .await
                .map_err(map_err)?;
                sqlx::query(
                    "UPDATE song_files SET active = FALSE
                     WHERE song_id = $1 AND file_type = $2 AND label = $3 AND file_name = $4 AND active = TRUE",
                )
                .bind(song_id)
                .bind(&file.kind)
                .bind(&file.label)
                .bind(&file.file_name)
                .execute(&mut *tx)
                .await
                .map_err(map_err)?;
                row.try_get("max_ver").map_err(map_err)?
            }
        };

        sqlx::query(
            "INSERT INTO song_files (
                id, song_id, file_type, label, voice_id, file_name, storage_key,
                mime_type, size_bytes, duration_sec, active, uploaded_at, version
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,$11,$12)",
        )
        .bind(&file.id)
        .bind(song_id)
        .bind(&file.kind)
        .bind(&file.label)
        .bind(&file.voice_id)
        .bind(&file.file_name)
        .bind(&file.storage_key)
        .bind(&file.mime_type)
        .bind(file.size_bytes as i64)
        .bind(file.duration_sec)
        .bind(&file.uploaded_at)
        .bind(prev_version + 1)
        .execute(&mut *tx)
        .await
        .map_err(map_err)?;

        sqlx::query("UPDATE songs SET updated_at = $2 WHERE id = $1")
            .bind(song_id)
            .bind(now_iso)
            .execute(&mut *tx)
            .await
            .map_err(map_err)?;

        tx.commit().await.map_err(map_err)?;
        let song = self.song_json(song_id).await?.unwrap_or(Value::Null);
        Ok(Some(AttachResult { song, attached: true }))
    }

    async fn find_song_file(&self, song_id: &str, file_id: &str) -> RepoResult<Option<SongFileRef>> {
        let row = sqlx::query("SELECT id, song_id, storage_key FROM song_files WHERE song_id = $1 AND id = $2")
            .bind(song_id)
            .bind(file_id)
            .fetch_optional(&self.pool)
            .await
            .map_err(map_err)?;
        row.map(|r| {
            Ok(SongFileRef {
                id: r.try_get("id").map_err(map_err)?,
                song_id: r.try_get("song_id").map_err(map_err)?,
                storage_key: r.try_get("storage_key").map_err(map_err)?,
            })
        })
        .transpose()
    }

    async fn detach_file(&self, song_id: &str, file_id: &str, now_iso: &str) -> RepoResult<Option<Value>> {
        let mut tx = self.pool.begin().await.map_err(map_err)?;
        let res = sqlx::query("DELETE FROM song_files WHERE song_id = $1 AND id = $2")
            .bind(song_id)
            .bind(file_id)
            .execute(&mut *tx)
            .await
            .map_err(map_err)?;
        if res.rows_affected() == 0 {
            tx.rollback().await.map_err(map_err)?;
            return Ok(None);
        }
        sqlx::query("UPDATE songs SET updated_at = $2 WHERE id = $1")
            .bind(song_id)
            .bind(now_iso)
            .execute(&mut *tx)
            .await
            .map_err(map_err)?;
        tx.commit().await.map_err(map_err)?;
        self.song_json(song_id).await
    }

    async fn create_pending_upload(&self, upload: &PendingUpload) -> RepoResult<()> {
        sqlx::query(
            "INSERT INTO pending_uploads (
                storage_key, song_id, kind, label, voice_id, file_name, mime_type,
                declared_size, replace_mode, duration_sec, created_by, created_at, expires_at
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
             ON CONFLICT (storage_key) DO UPDATE SET
               song_id = EXCLUDED.song_id,
               expires_at = EXCLUDED.expires_at",
        )
        .bind(&upload.storage_key)
        .bind(&upload.song_id)
        .bind(&upload.kind)
        .bind(&upload.label)
        .bind(&upload.voice_id)
        .bind(&upload.file_name)
        .bind(&upload.mime_type)
        .bind(upload.declared_size as i64)
        .bind(&upload.replace_mode)
        .bind(upload.duration_sec)
        .bind(&upload.created_by)
        .bind(&upload.created_at)
        .bind(&upload.expires_at)
        .execute(&self.pool)
        .await
        .map_err(map_err)?;
        Ok(())
    }

    async fn find_pending_upload(&self, key: &str) -> RepoResult<Option<PendingUpload>> {
        let row = sqlx::query(
            "SELECT storage_key, song_id, kind, label, voice_id, file_name, mime_type,
                    declared_size, replace_mode, duration_sec, created_by, created_at, expires_at
             FROM pending_uploads WHERE storage_key = $1",
        )
        .bind(key)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        row.as_ref().map(pending_from_row).transpose()
    }

    async fn delete_pending_upload(&self, key: &str) -> RepoResult<()> {
        sqlx::query("DELETE FROM pending_uploads WHERE storage_key = $1")
            .bind(key)
            .execute(&self.pool)
            .await
            .map_err(map_err)?;
        Ok(())
    }

    async fn list_expired_pending_uploads(&self, cutoff_iso: &str) -> RepoResult<Vec<PendingUpload>> {
        let rows = sqlx::query(
            "SELECT storage_key, song_id, kind, label, voice_id, file_name, mime_type,
                    declared_size, replace_mode, duration_sec, created_by, created_at, expires_at
             FROM pending_uploads WHERE created_at <= $1",
        )
        .bind(cutoff_iso)
        .fetch_all(&self.pool)
        .await
        .map_err(map_err)?;
        rows.iter().map(pending_from_row).collect()
    }
}
