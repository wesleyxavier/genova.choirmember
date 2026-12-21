//! PostgreSQL adapters for `ChoirRepository`, `NoticeRepository`,
//! `PresentationRepository` and `SongRepository`.

use std::collections::HashMap;

use async_trait::async_trait;
use serde_json::{Number, Value};
use sqlx::{PgPool, Row};

use super::map_err;
use crate::application::catalog::ports::{
    ChoirRepository, NoticeRepository, PresentationRepository, SongRepository,
};
use crate::application::error::RepoResult;
use crate::domain::catalog::choir::{Choir, ChoirVoice};
use crate::domain::catalog::notice::Notice;
use crate::domain::catalog::presentation::{Presentation, PresentationSongRef};
use crate::domain::catalog::song::{normalize_title, Song, SongFile};

fn num_from_f64(value: f64) -> Number {
    if value.fract() == 0.0 && value >= i64::MIN as f64 && value <= i64::MAX as f64 {
        Number::from(value as i64)
    } else {
        Number::from_f64(value).unwrap_or_else(|| Number::from(0))
    }
}

fn num_to_f64(n: &Number) -> f64 {
    n.as_f64().unwrap_or(0.0)
}

// ------------------------------------------------------------------ Choir

pub struct PgChoirRepository {
    pool: PgPool,
}

impl PgChoirRepository {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

#[async_trait]
impl ChoirRepository for PgChoirRepository {
    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Choir>> {
        let row = sqlx::query(
            "SELECT id, slug, name, church, conductor_note, regente_name, voices FROM choirs WHERE id = $1",
        )
        .bind(id)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        let Some(row) = row else { return Ok(None) };
        let voices_json: Value = row.try_get("voices").map_err(map_err)?;
        let voices: Vec<ChoirVoice> = serde_json::from_value(voices_json).unwrap_or_default();
        Ok(Some(Choir {
            id: row.try_get("id").map_err(map_err)?,
            slug: row.try_get("slug").map_err(map_err)?,
            name: row.try_get("name").map_err(map_err)?,
            church: row.try_get("church").map_err(map_err)?,
            conductor_note: row.try_get("conductor_note").map_err(map_err)?,
            regente_name: row.try_get("regente_name").map_err(map_err)?,
            voices,
        }))
    }

    async fn save(&self, choir: &Choir) -> RepoResult<()> {
        let voices_json = serde_json::to_value(&choir.voices).unwrap_or_else(|_| Value::Array(vec![]));
        sqlx::query(
            "INSERT INTO choirs (id, slug, name, church, conductor_note, regente_name, voices)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (id) DO UPDATE SET
               slug = EXCLUDED.slug,
               name = EXCLUDED.name,
               church = EXCLUDED.church,
               conductor_note = EXCLUDED.conductor_note,
               regente_name = EXCLUDED.regente_name,
               voices = EXCLUDED.voices",
        )
        .bind(&choir.id)
        .bind(&choir.slug)
        .bind(&choir.name)
        .bind(&choir.church)
        .bind(&choir.conductor_note)
        .bind(&choir.regente_name)
        .bind(voices_json)
        .execute(&self.pool)
        .await
        .map_err(map_err)?;
        Ok(())
    }
}

// ----------------------------------------------------------------- Notice

pub struct PgNoticeRepository {
    pool: PgPool,
}

impl PgNoticeRepository {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }
}

fn notice_from_row(row: &sqlx::postgres::PgRow) -> RepoResult<Notice> {
    Ok(Notice {
        id: row.try_get("id").map_err(map_err)?,
        choir_id: row.try_get("choir_id").map_err(map_err)?,
        text: row.try_get("text").map_err(map_err)?,
        active: row.try_get("active").map_err(map_err)?,
        created_at: row.try_get("created_at").map_err(map_err)?,
        updated_at: row.try_get("updated_at").map_err(map_err)?,
    })
}

#[async_trait]
impl NoticeRepository for PgNoticeRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Notice>> {
        let rows = sqlx::query(
            "SELECT id, choir_id, text, active, created_at, updated_at
             FROM notices WHERE choir_id = $1 ORDER BY created_at DESC",
        )
        .bind(choir_id)
        .fetch_all(&self.pool)
        .await
        .map_err(map_err)?;
        rows.iter().map(notice_from_row).collect()
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Notice>> {
        let row = sqlx::query(
            "SELECT id, choir_id, text, active, created_at, updated_at FROM notices WHERE id = $1",
        )
        .bind(id)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        row.as_ref().map(notice_from_row).transpose()
    }

    async fn save(&self, notice: &Notice) -> RepoResult<()> {
        sqlx::query(
            "INSERT INTO notices (id, choir_id, text, active, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (id) DO UPDATE SET
               choir_id = EXCLUDED.choir_id,
               text = EXCLUDED.text,
               active = EXCLUDED.active,
               created_at = EXCLUDED.created_at,
               updated_at = EXCLUDED.updated_at",
        )
        .bind(&notice.id)
        .bind(&notice.choir_id)
        .bind(&notice.text)
        .bind(notice.active)
        .bind(&notice.created_at)
        .bind(&notice.updated_at)
        .execute(&self.pool)
        .await
        .map_err(map_err)?;
        Ok(())
    }

    async fn delete(&self, id: &str) -> RepoResult<bool> {
        let res = sqlx::query("DELETE FROM notices WHERE id = $1")
            .bind(id)
            .execute(&self.pool)
            .await
            .map_err(map_err)?;
        Ok(res.rows_affected() > 0)
    }
}

// ----------------------------------------------------------- Presentation

pub struct PgPresentationRepository {
    pool: PgPool,
}

impl PgPresentationRepository {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }

    async fn load_song_refs(&self, presentation_ids: &[String]) -> RepoResult<HashMap<String, Vec<PresentationSongRef>>> {
        let mut map: HashMap<String, Vec<PresentationSongRef>> = HashMap::new();
        if presentation_ids.is_empty() {
            return Ok(map);
        }
        let rows = sqlx::query(
            "SELECT presentation_id, song_id, sort_order, note
             FROM presentation_songs
             WHERE presentation_id = ANY($1)
             ORDER BY sort_order ASC, song_id ASC",
        )
        .bind(presentation_ids)
        .fetch_all(&self.pool)
        .await
        .map_err(map_err)?;
        for row in rows {
            let pid: String = row.try_get("presentation_id").map_err(map_err)?;
            let song_id: String = row.try_get("song_id").map_err(map_err)?;
            let order: f64 = row.try_get("sort_order").map_err(map_err)?;
            let note: Option<String> = row.try_get("note").map_err(map_err)?;
            map.entry(pid).or_default().push(PresentationSongRef {
                song_id,
                order: num_from_f64(order),
                note,
            });
        }
        Ok(map)
    }
}

fn presentation_from_row(
    row: &sqlx::postgres::PgRow,
    songs: Vec<PresentationSongRef>,
) -> RepoResult<Presentation> {
    let dates_json: Value = row.try_get("dates").map_err(map_err)?;
    let dates: Vec<String> = serde_json::from_value(dates_json).unwrap_or_default();
    let order: f64 = row.try_get("sort_order").map_err(map_err)?;
    let p = Presentation {
        id: row.try_get("id").map_err(map_err)?,
        choir_id: row.try_get("choir_id").map_err(map_err)?,
        name: row.try_get("name").map_err(map_err)?,
        status: row.try_get("status").map_err(map_err)?,
        order: num_from_f64(order),
        drive_url: row.try_get("drive_url").map_err(map_err)?,
        published: row.try_get("published").map_err(map_err)?,
        songs: (!songs.is_empty()).then_some(songs),
        date: row.try_get("date_legacy").map_err(map_err)?,
        dates,
        time: row.try_get("event_time").map_err(map_err)?,
        active_from: row.try_get("active_from").map_err(map_err)?,
        active_until: row.try_get("active_until").map_err(map_err)?,
    };
    Ok(p.normalized())
}

#[async_trait]
impl PresentationRepository for PgPresentationRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Presentation>> {
        let rows = sqlx::query(
            "SELECT id, choir_id, name, status, sort_order, drive_url, published,
                    date_legacy, dates, event_time, active_from, active_until
             FROM presentations WHERE choir_id = $1 ORDER BY sort_order ASC",
        )
        .bind(choir_id)
        .fetch_all(&self.pool)
        .await
        .map_err(map_err)?;
        let ids: Vec<String> = rows
            .iter()
            .filter_map(|r| r.try_get::<String, _>("id").ok())
            .collect();
        let mut refs_map = self.load_song_refs(&ids).await?;
        rows.iter()
            .map(|r| {
                let id: String = r.try_get("id").map_err(map_err)?;
                let songs = refs_map.remove(&id).unwrap_or_default();
                presentation_from_row(r, songs)
            })
            .collect()
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Presentation>> {
        let row = sqlx::query(
            "SELECT id, choir_id, name, status, sort_order, drive_url, published,
                    date_legacy, dates, event_time, active_from, active_until
             FROM presentations WHERE id = $1",
        )
        .bind(id)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        let Some(row) = row else { return Ok(None) };
        let mut refs_map = self.load_song_refs(&[id.to_string()]).await?;
        let songs = refs_map.remove(id).unwrap_or_default();
        presentation_from_row(&row, songs).map(Some)
    }

    async fn save(&self, presentation: &Presentation) -> RepoResult<()> {
        let p = presentation.clone().normalized();
        let dates_json = serde_json::to_value(&p.dates).unwrap_or_else(|_| Value::Array(vec![]));
        let mut tx = self.pool.begin().await.map_err(map_err)?;
        sqlx::query(
            "INSERT INTO presentations (
                id, choir_id, name, status, sort_order, drive_url, published,
                date_legacy, dates, event_time, active_from, active_until
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
             ON CONFLICT (id) DO UPDATE SET
               choir_id = EXCLUDED.choir_id,
               name = EXCLUDED.name,
               status = EXCLUDED.status,
               sort_order = EXCLUDED.sort_order,
               drive_url = EXCLUDED.drive_url,
               published = EXCLUDED.published,
               date_legacy = EXCLUDED.date_legacy,
               dates = EXCLUDED.dates,
               event_time = EXCLUDED.event_time,
               active_from = EXCLUDED.active_from,
               active_until = EXCLUDED.active_until",
        )
        .bind(&p.id)
        .bind(&p.choir_id)
        .bind(&p.name)
        .bind(&p.status)
        .bind(num_to_f64(&p.order))
        .bind(&p.drive_url)
        .bind(p.published)
        .bind(&p.date)
        .bind(dates_json)
        .bind(&p.time)
        .bind(&p.active_from)
        .bind(&p.active_until)
        .execute(&mut *tx)
        .await
        .map_err(map_err)?;

        if let Some(songs) = p.songs {
            sqlx::query("DELETE FROM presentation_songs WHERE presentation_id = $1")
                .bind(&p.id)
                .execute(&mut *tx)
                .await
                .map_err(map_err)?;
            for s in songs {
                sqlx::query(
                    "INSERT INTO presentation_songs (presentation_id, song_id, sort_order, note)
                     VALUES ($1, $2, $3, $4)
                     ON CONFLICT (presentation_id, song_id) DO UPDATE SET
                       sort_order = EXCLUDED.sort_order,
                       note = EXCLUDED.note",
                )
                .bind(&p.id)
                .bind(&s.song_id)
                .bind(num_to_f64(&s.order))
                .bind(&s.note)
                .execute(&mut *tx)
                .await
                .map_err(map_err)?;
            }
        }
        tx.commit().await.map_err(map_err)?;
        Ok(())
    }

    async fn delete(&self, id: &str) -> RepoResult<bool> {
        let res = sqlx::query("DELETE FROM presentations WHERE id = $1")
            .bind(id)
            .execute(&self.pool)
            .await
            .map_err(map_err)?;
        Ok(res.rows_affected() > 0)
    }
}

// ------------------------------------------------------------------- Song

pub struct PgSongRepository {
    pool: PgPool,
}

impl PgSongRepository {
    pub fn new(pool: PgPool) -> Self {
        Self { pool }
    }

    pub(crate) async fn load_files(&self, song_ids: &[String]) -> RepoResult<HashMap<String, Vec<SongFile>>> {
        let mut map: HashMap<String, Vec<SongFile>> = HashMap::new();
        if song_ids.is_empty() {
            return Ok(map);
        }
        let rows = sqlx::query(
            "SELECT id, song_id, file_type, label, voice_id, file_name, storage_key,
                    mime_type, size_bytes, duration_sec, active, uploaded_at, version,
                    original, opus, conversion, source
             FROM song_files
             WHERE song_id = ANY($1)
             ORDER BY uploaded_at ASC, id ASC",
        )
        .bind(song_ids)
        .fetch_all(&self.pool)
        .await
        .map_err(map_err)?;
        for row in rows {
            let song_id: String = row.try_get("song_id").map_err(map_err)?;
            let size_bytes: i64 = row.try_get("size_bytes").map_err(map_err)?;
            let duration_sec: Option<i64> = row.try_get("duration_sec").map_err(map_err)?;
            let version: i64 = row.try_get("version").map_err(map_err)?;
            map.entry(song_id.clone()).or_default().push(SongFile {
                id: row.try_get("id").map_err(map_err)?,
                song_id,
                file_type: row.try_get("file_type").map_err(map_err)?,
                label: row.try_get("label").map_err(map_err)?,
                voice_id: row.try_get("voice_id").map_err(map_err)?,
                file_name: row.try_get("file_name").map_err(map_err)?,
                storage_key: row.try_get("storage_key").map_err(map_err)?,
                mime_type: row.try_get("mime_type").map_err(map_err)?,
                size_bytes: Number::from(size_bytes.max(0) as u64),
                duration_sec: duration_sec.map(Number::from),
                active: row.try_get("active").map_err(map_err)?,
                uploaded_at: row.try_get("uploaded_at").map_err(map_err)?,
                original: row.try_get("original").map_err(map_err)?,
                opus: row.try_get("opus").map_err(map_err)?,
                version: Some(Number::from(version)),
                conversion: row.try_get("conversion").map_err(map_err)?,
                source: row.try_get("source").map_err(map_err)?,
            });
        }
        Ok(map)
    }

    async fn upsert_song_row(
        tx: &mut sqlx::Transaction<'_, sqlx::Postgres>,
        song: &Song,
    ) -> RepoResult<()> {
        let title_norm = song.title_norm.clone().unwrap_or_else(|| normalize_title(&song.title));
        sqlx::query(
            "INSERT INTO songs (
                id, choir_id, presentation_id, title, title_norm, note, published,
                status, active_from, active_until, delete_at, updated_at, created_at
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
             ON CONFLICT (id) DO UPDATE SET
               choir_id = EXCLUDED.choir_id,
               presentation_id = EXCLUDED.presentation_id,
               title = EXCLUDED.title,
               title_norm = EXCLUDED.title_norm,
               note = EXCLUDED.note,
               published = EXCLUDED.published,
               status = EXCLUDED.status,
               active_from = EXCLUDED.active_from,
               active_until = EXCLUDED.active_until,
               delete_at = EXCLUDED.delete_at,
               updated_at = EXCLUDED.updated_at,
               created_at = EXCLUDED.created_at",
        )
        .bind(&song.id)
        .bind(&song.choir_id)
        .bind(&song.presentation_id)
        .bind(&song.title)
        .bind(&title_norm)
        .bind(&song.note)
        .bind(song.published)
        .bind(&song.status)
        .bind(&song.active_from)
        .bind(&song.active_until)
        .bind(&song.delete_at)
        .bind(&song.updated_at)
        .bind(&song.created_at)
        .execute(&mut **tx)
        .await
        .map_err(map_err)?;
        Ok(())
    }
}

pub(crate) fn song_from_row(row: &sqlx::postgres::PgRow, files: Vec<SongFile>) -> RepoResult<Song> {
    Ok(Song {
        id: row.try_get("id").map_err(map_err)?,
        choir_id: row.try_get("choir_id").map_err(map_err)?,
        presentation_id: row.try_get("presentation_id").map_err(map_err)?,
        title: row.try_get("title").map_err(map_err)?,
        title_norm: row.try_get("title_norm").map_err(map_err)?,
        note: row.try_get("note").map_err(map_err)?,
        published: row.try_get("published").map_err(map_err)?,
        status: row.try_get("status").map_err(map_err)?,
        active_from: row.try_get("active_from").map_err(map_err)?,
        active_until: row.try_get("active_until").map_err(map_err)?,
        delete_at: row.try_get("delete_at").map_err(map_err)?,
        updated_at: row.try_get("updated_at").map_err(map_err)?,
        created_at: row.try_get("created_at").map_err(map_err)?,
        files,
    })
}

#[async_trait]
impl SongRepository for PgSongRepository {
    async fn list_by_choir(&self, choir_id: &str) -> RepoResult<Vec<Song>> {
        let rows = sqlx::query(
            "SELECT id, choir_id, presentation_id, title, title_norm, note, published,
                    status, active_from, active_until, delete_at, updated_at, created_at
             FROM songs WHERE choir_id = $1 ORDER BY created_at DESC",
        )
        .bind(choir_id)
        .fetch_all(&self.pool)
        .await
        .map_err(map_err)?;
        let ids: Vec<String> = rows.iter().filter_map(|r| r.try_get::<String, _>("id").ok()).collect();
        let mut files_map = self.load_files(&ids).await?;
        rows.iter()
            .map(|r| {
                let id: String = r.try_get("id").map_err(map_err)?;
                let files = files_map.remove(&id).unwrap_or_default();
                song_from_row(r, files)
            })
            .collect()
    }

    async fn find_by_id(&self, id: &str) -> RepoResult<Option<Song>> {
        let row = sqlx::query(
            "SELECT id, choir_id, presentation_id, title, title_norm, note, published,
                    status, active_from, active_until, delete_at, updated_at, created_at
             FROM songs WHERE id = $1",
        )
        .bind(id)
        .fetch_optional(&self.pool)
        .await
        .map_err(map_err)?;
        let Some(row) = row else { return Ok(None) };
        let mut files_map = self.load_files(&[id.to_string()]).await?;
        let files = files_map.remove(id).unwrap_or_default();
        song_from_row(&row, files).map(Some)
    }

    async fn find_by_ids(&self, ids: &[String]) -> RepoResult<Vec<Song>> {
        if ids.is_empty() {
            return Ok(Vec::new());
        }
        let rows = sqlx::query(
            "SELECT id, choir_id, presentation_id, title, title_norm, note, published,
                    status, active_from, active_until, delete_at, updated_at, created_at
             FROM songs WHERE id = ANY($1)",
        )
        .bind(ids)
        .fetch_all(&self.pool)
        .await
        .map_err(map_err)?;
        let loaded_ids: Vec<String> = rows.iter().filter_map(|r| r.try_get::<String, _>("id").ok()).collect();
        let mut files_map = self.load_files(&loaded_ids).await?;
        rows.iter()
            .map(|r| {
                let id: String = r.try_get("id").map_err(map_err)?;
                let files = files_map.remove(&id).unwrap_or_default();
                song_from_row(r, files)
            })
            .collect()
    }

    async fn title_taken(&self, choir_id: &str, title_norm: &str, except_id: &str) -> RepoResult<bool> {
        let row = sqlx::query(
            "SELECT EXISTS (
                SELECT 1 FROM songs
                WHERE choir_id = $1 AND title_norm = $2 AND id <> $3
                  AND (delete_at IS NULL OR delete_at = '')
             ) AS taken",
        )
        .bind(choir_id)
        .bind(title_norm)
        .bind(except_id)
        .fetch_one(&self.pool)
        .await
        .map_err(map_err)?;
        row.try_get("taken").map_err(map_err)
    }

    async fn save(&self, song: &Song) -> RepoResult<()> {
        let mut tx = self.pool.begin().await.map_err(map_err)?;
        Self::upsert_song_row(&mut tx, song).await?;
        sqlx::query("DELETE FROM song_files WHERE song_id = $1")
            .bind(&song.id)
            .execute(&mut *tx)
            .await
            .map_err(map_err)?;
        for file in &song.files {
            sqlx::query(
                "INSERT INTO song_files (
                    id, song_id, file_type, label, voice_id, file_name, storage_key,
                    mime_type, size_bytes, duration_sec, active, uploaded_at, version,
                    original, opus, conversion, source
                 ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)",
            )
            .bind(&file.id)
            .bind(&song.id)
            .bind(&file.file_type)
            .bind(&file.label)
            .bind(&file.voice_id)
            .bind(&file.file_name)
            .bind(&file.storage_key)
            .bind(&file.mime_type)
            .bind(file.size_bytes.as_u64().unwrap_or(0) as i64)
            .bind(file.duration_sec.as_ref().and_then(Number::as_i64))
            .bind(file.active)
            .bind(&file.uploaded_at)
            .bind(file.version.as_ref().and_then(Number::as_i64).unwrap_or(1))
            .bind(&file.original)
            .bind(&file.opus)
            .bind(&file.conversion)
            .bind(&file.source)
            .execute(&mut *tx)
            .await
            .map_err(map_err)?;
        }
        tx.commit().await.map_err(map_err)?;
        Ok(())
    }

    async fn save_metadata(&self, song: &Song) -> RepoResult<()> {
        let mut tx = self.pool.begin().await.map_err(map_err)?;
        Self::upsert_song_row(&mut tx, song).await?;
        tx.commit().await.map_err(map_err)?;
        Ok(())
    }

    async fn mark_deleted(&self, id: &str, delete_at: &str, updated_at: &str) -> RepoResult<bool> {
        let res = sqlx::query("UPDATE songs SET delete_at = $2, updated_at = $3 WHERE id = $1")
            .bind(id)
            .bind(delete_at)
            .bind(updated_at)
            .execute(&self.pool)
            .await
            .map_err(map_err)?;
        Ok(res.rows_affected() > 0)
    }

    async fn clear_deleted(&self, id: &str, updated_at: &str) -> RepoResult<bool> {
        let res = sqlx::query("UPDATE songs SET delete_at = NULL, updated_at = $2 WHERE id = $1")
            .bind(id)
            .bind(updated_at)
            .execute(&self.pool)
            .await
            .map_err(map_err)?;
        Ok(res.rows_affected() > 0)
    }

    async fn delete_permanently(&self, id: &str) -> RepoResult<()> {
        sqlx::query("DELETE FROM songs WHERE id = $1")
            .bind(id)
            .execute(&self.pool)
            .await
            .map_err(map_err)?;
        Ok(())
    }

    async fn list_expired_trash(&self, choir_id: Option<&str>, now_iso: &str) -> RepoResult<Vec<Song>> {
        let rows = match choir_id {
            Some(cid) => sqlx::query(
                "SELECT id, choir_id, presentation_id, title, title_norm, note, published,
                        status, active_from, active_until, delete_at, updated_at, created_at
                 FROM songs
                 WHERE choir_id = $1 AND delete_at IS NOT NULL AND delete_at <> '' AND delete_at <= $2",
            )
            .bind(cid)
            .bind(now_iso)
            .fetch_all(&self.pool)
            .await
            .map_err(map_err)?,
            None => sqlx::query(
                "SELECT id, choir_id, presentation_id, title, title_norm, note, published,
                        status, active_from, active_until, delete_at, updated_at, created_at
                 FROM songs
                 WHERE delete_at IS NOT NULL AND delete_at <> '' AND delete_at <= $1",
            )
            .bind(now_iso)
            .fetch_all(&self.pool)
            .await
            .map_err(map_err)?,
        };
        let ids: Vec<String> = rows.iter().filter_map(|r| r.try_get::<String, _>("id").ok()).collect();
        let mut files_map = self.load_files(&ids).await?;
        rows.iter()
            .map(|r| {
                let id: String = r.try_get("id").map_err(map_err)?;
                let files = files_map.remove(&id).unwrap_or_default();
                song_from_row(r, files)
            })
            .collect()
    }

    async fn voices_in_use(&self, choir_id: &str, voice_ids: &[String]) -> RepoResult<bool> {
        if voice_ids.is_empty() {
            return Ok(false);
        }
        let row = sqlx::query(
            "SELECT EXISTS (
                SELECT 1 FROM song_files sf
                INNER JOIN songs s ON s.id = sf.song_id
                WHERE s.choir_id = $1 AND sf.voice_id = ANY($2)
             ) AS in_use",
        )
        .bind(choir_id)
        .bind(voice_ids)
        .fetch_one(&self.pool)
        .await
        .map_err(map_err)?;
        row.try_get("in_use").map_err(map_err)
    }
}
