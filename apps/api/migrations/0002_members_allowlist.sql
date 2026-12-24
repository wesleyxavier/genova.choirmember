-- Allowlist of authorized choir members for individual social login.
-- RLS is enabled with no anon/authenticated policies so PostgREST never exposes rows.

CREATE TABLE IF NOT EXISTS members (
    id           TEXT PRIMARY KEY,
    choir_id     TEXT NOT NULL,
    email        TEXT NOT NULL,
    role         TEXT NOT NULL CHECK (role IN ('conductor', 'chorister')),
    display_name TEXT,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL,
    UNIQUE (choir_id, email)
);

CREATE INDEX IF NOT EXISTS idx_members_choir_role_email
    ON members (choir_id, role, email);

ALTER TABLE members ENABLE ROW LEVEL SECURITY;
