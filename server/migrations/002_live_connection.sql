-- DZOverlay migration 002: unified-event columns, session separation,
-- simulated/real separation indexes. Additive and idempotent; safe to run
-- after 001_init.sql. PostgresStore also applies equivalent DDL on startup
-- when DATABASE_URL is configured.
BEGIN;

ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS session_id TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS raw_type TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS like_count BIGINT
  CHECK (like_count IS NULL OR like_count >= 0);
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS total_like_count BIGINT
  CHECK (total_like_count IS NULL OR total_like_count >= 0);
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS follower_count BIGINT
  CHECK (follower_count IS NULL OR follower_count >= 0);
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS gift_image_url TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS repeat_end BOOLEAN;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS username TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS display_name TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- shares/chats join the supporter buckets (coins/gift_count/follows/likes
-- already exist). Simulated events are stored with simulated=TRUE and are
-- never aggregated into supporter_stats.
ALTER TABLE supporter_stats ADD COLUMN IF NOT EXISTS shares BIGINT NOT NULL DEFAULT 0;
ALTER TABLE supporter_stats ADD COLUMN IF NOT EXISTS chats BIGINT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS stream_sessions (
  id          TEXT PRIMARY KEY,
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_stream_events_session
  ON stream_events (session_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_stream_events_real_occurred
  ON stream_events (occurred_at DESC) WHERE simulated = FALSE;

COMMIT;
