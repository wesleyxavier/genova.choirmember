-- Initial catalog and maintenance schema for Kit de Ensaio do Coral.
-- RLS is enabled without anon/authenticated policies so Supabase PostgREST
-- never exposes these tables; the Rust backend connects as postgres/service_role.

CREATE TABLE IF NOT EXISTS choirs (
    id              TEXT PRIMARY KEY,
    slug            TEXT NOT NULL,
    name            TEXT NOT NULL DEFAULT '',
    church          TEXT NOT NULL DEFAULT '',
    conductor_note  TEXT,
    regente_name    TEXT,
    voices          JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS notices (
    id          TEXT PRIMARY KEY,
    choir_id    TEXT NOT NULL,
    text        TEXT NOT NULL,
    active      BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notices_choir_created ON notices (choir_id, created_at DESC);

CREATE TABLE IF NOT EXISTS presentations (
    id            TEXT PRIMARY KEY,
    choir_id      TEXT NOT NULL,
    name          TEXT NOT NULL DEFAULT '',
    status        TEXT NOT NULL DEFAULT '',
    sort_order    DOUBLE PRECISION NOT NULL DEFAULT 1,
    drive_url     TEXT,
    published     BOOLEAN,
    date_legacy   TEXT,
    dates         JSONB NOT NULL DEFAULT '[]'::jsonb,
    event_time    TEXT,
    active_from   TEXT,
    active_until  TEXT
);
CREATE INDEX IF NOT EXISTS idx_presentations_choir_order ON presentations (choir_id, sort_order ASC);

CREATE TABLE IF NOT EXISTS songs (
    id               TEXT PRIMARY KEY,
    choir_id         TEXT NOT NULL,
    presentation_id  TEXT NOT NULL DEFAULT '',
    title            TEXT NOT NULL,
    title_norm       TEXT NOT NULL,
    note             TEXT,
    published        BOOLEAN NOT NULL DEFAULT TRUE,
    status           TEXT,
    active_from      TEXT,
    active_until     TEXT,
    delete_at        TEXT,
    updated_at       TEXT NOT NULL,
    created_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_songs_choir_created ON songs (choir_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_songs_choir_title_norm ON songs (choir_id, title_norm);
CREATE INDEX IF NOT EXISTS idx_songs_delete_at ON songs (delete_at) WHERE delete_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS presentation_songs (
    presentation_id  TEXT NOT NULL REFERENCES presentations(id) ON DELETE CASCADE,
    song_id          TEXT NOT NULL,
    sort_order       DOUBLE PRECISION NOT NULL DEFAULT 1,
    note             TEXT,
    PRIMARY KEY (presentation_id, song_id)
);
CREATE INDEX IF NOT EXISTS idx_presentation_songs_song ON presentation_songs (song_id);

CREATE TABLE IF NOT EXISTS song_files (
    id            TEXT PRIMARY KEY,
    song_id       TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    file_type     TEXT NOT NULL,
    label         TEXT NOT NULL,
    voice_id      TEXT,
    file_name     TEXT NOT NULL,
    storage_key   TEXT NOT NULL,
    mime_type     TEXT NOT NULL,
    size_bytes    BIGINT NOT NULL,
    duration_sec  BIGINT,
    active        BOOLEAN NOT NULL DEFAULT TRUE,
    uploaded_at   TEXT NOT NULL,
    version       BIGINT NOT NULL DEFAULT 1,
    original      JSONB,
    opus          JSONB,
    conversion    JSONB,
    source        JSONB
);
CREATE INDEX IF NOT EXISTS idx_song_files_song_id ON song_files (song_id);
CREATE INDEX IF NOT EXISTS idx_song_files_storage_key_active ON song_files (storage_key) WHERE active = TRUE;

CREATE TABLE IF NOT EXISTS pending_uploads (
    storage_key    TEXT PRIMARY KEY,
    song_id        TEXT NOT NULL,
    kind           TEXT NOT NULL,
    label          TEXT NOT NULL,
    voice_id       TEXT,
    file_name      TEXT NOT NULL,
    mime_type      TEXT NOT NULL,
    declared_size  BIGINT NOT NULL,
    replace_mode   TEXT NOT NULL,
    duration_sec   BIGINT,
    created_by     TEXT NOT NULL DEFAULT '',
    created_at     TEXT NOT NULL,
    expires_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_uploads_created_at ON pending_uploads (created_at);

CREATE TABLE IF NOT EXISTS cron_runs (
    job_name     TEXT PRIMARY KEY,
    last_run_at  TEXT NOT NULL
);

ALTER TABLE choirs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE presentations ENABLE ROW LEVEL SECURITY;
ALTER TABLE songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE presentation_songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE song_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE pending_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE cron_runs ENABLE ROW LEVEL SECURITY;
