-- DZOverlay initial schema (PostgreSQL 14+).
-- Apply: psql "$DATABASE_URL" -f migrations/001_init.sql
-- NOTE: the runtime does not use Postgres yet (in-memory Store); this schema is
-- the target for the future PostgresStore implementation of the Store interface.
BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id           BIGSERIAL PRIMARY KEY,
  platform     TEXT NOT NULL CHECK (platform IN ('tiktok','twitch','youtube','kick','simulator','unknown')),
  platform_user_id TEXT NOT NULL,
  username     TEXT NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url   TEXT,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (platform, platform_user_id)
);

CREATE TABLE IF NOT EXISTS stream_events (
  id           TEXT PRIMARY KEY,               -- normalized StreamEvent.id
  platform     TEXT NOT NULL,
  type         TEXT NOT NULL CHECK (type IN ('follow','gift','like','chat','share','subscribe','raid','superchat','member','viewerCount','join','custom')),
  user_id      BIGINT REFERENCES users(id) ON DELETE SET NULL,
  occurred_at  TIMESTAMPTZ NOT NULL,
  simulated    BOOLEAN NOT NULL DEFAULT FALSE,
  gift_id      TEXT,
  gift_name    TEXT,
  gift_count   INTEGER CHECK (gift_count IS NULL OR gift_count >= 0),
  gift_coins   BIGINT  CHECK (gift_coins IS NULL OR gift_coins >= 0), -- total coins for the event
  amount       NUMERIC,
  message      TEXT,
  viewer_count INTEGER CHECK (viewer_count IS NULL OR viewer_count >= 0),
  raw          JSONB,                          -- only if producer/server opts in
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stream_events_occurred ON stream_events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_stream_events_user_time ON stream_events (user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_stream_events_type_time ON stream_events (type, occurred_at DESC);

-- One row per user per UTC day; leaderboard periods sum these buckets.
CREATE TABLE IF NOT EXISTS supporter_stats (
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bucket_date DATE NOT NULL,                   -- UTC date of the events
  coins       BIGINT NOT NULL DEFAULT 0,
  gift_count  BIGINT NOT NULL DEFAULT 0,
  event_count BIGINT NOT NULL DEFAULT 0,
  follows     BIGINT NOT NULL DEFAULT 0,
  likes       BIGINT NOT NULL DEFAULT 0,
  last_event_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, bucket_date)
);
CREATE INDEX IF NOT EXISTS idx_supporter_stats_date_coins ON supporter_stats (bucket_date, coins DESC);

CREATE TABLE IF NOT EXISTS widget_settings (
  id         BIGSERIAL PRIMARY KEY,
  owner_key  TEXT NOT NULL,                    -- channel/overlay owner identifier
  widget_id  TEXT NOT NULL,
  settings   JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_key, widget_id)
);

-- Store only a hash (e.g. SHA-256 hex of a high-entropy key, or bcrypt/argon2).
-- Never store or log the plaintext key.
CREATE TABLE IF NOT EXISTS api_keys (
  id           BIGSERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  key_hash     TEXT NOT NULL UNIQUE,
  scopes       TEXT[] NOT NULL DEFAULT ARRAY['events:write'],
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ
);

COMMIT;
