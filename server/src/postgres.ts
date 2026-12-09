import { randomUUID } from "node:crypto";
import type { StreamEvent } from "./normalize";
import {
  periodStart, supporterDelta,
  type LeaderboardEntry, type ListFilter, type Metric, type Period, type Store,
} from "./store";

/** Minimal pool surface (pg.Pool satisfies it; tests inject a fake). */
export interface PgClient {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  release(): void;
}
export interface PgPool {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  connect(): Promise<PgClient>;
  end?(): Promise<void>;
}

const DDL = `
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  platform TEXT NOT NULL,
  platform_user_id TEXT NOT NULL,
  username TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (platform, platform_user_id)
);
CREATE TABLE IF NOT EXISTS stream_events (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  type TEXT NOT NULL,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  simulated BOOLEAN NOT NULL DEFAULT FALSE,
  session_id TEXT,
  raw_type TEXT,
  gift_id TEXT, gift_name TEXT,
  gift_count INTEGER CHECK (gift_count IS NULL OR gift_count >= 0),
  gift_coins BIGINT CHECK (gift_coins IS NULL OR gift_coins >= 0),
  gift_image_url TEXT, repeat_end BOOLEAN,
  amount NUMERIC, message TEXT,
  viewer_count INTEGER CHECK (viewer_count IS NULL OR viewer_count >= 0),
  like_count BIGINT, total_like_count BIGINT, follower_count BIGINT,
  username TEXT, display_name TEXT, avatar_url TEXT,
  raw JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS session_id TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS raw_type TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS like_count BIGINT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS total_like_count BIGINT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS follower_count BIGINT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS gift_image_url TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS repeat_end BOOLEAN;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS username TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS display_name TEXT;
ALTER TABLE stream_events ADD COLUMN IF NOT EXISTS avatar_url TEXT;
CREATE INDEX IF NOT EXISTS idx_stream_events_occurred ON stream_events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_stream_events_session ON stream_events (session_id, occurred_at DESC);
CREATE TABLE IF NOT EXISTS supporter_stats (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bucket_date DATE NOT NULL,
  coins BIGINT NOT NULL DEFAULT 0,
  gift_count BIGINT NOT NULL DEFAULT 0,
  event_count BIGINT NOT NULL DEFAULT 0,
  follows BIGINT NOT NULL DEFAULT 0,
  likes BIGINT NOT NULL DEFAULT 0,
  shares BIGINT NOT NULL DEFAULT 0,
  chats BIGINT NOT NULL DEFAULT 0,
  last_event_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, bucket_date)
);
ALTER TABLE supporter_stats ADD COLUMN IF NOT EXISTS shares BIGINT NOT NULL DEFAULT 0;
ALTER TABLE supporter_stats ADD COLUMN IF NOT EXISTS chats BIGINT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS stream_sessions (
  id TEXT PRIMARY KEY,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ
);
`;

const n = (v: unknown): number => {
  const x = typeof v === "string" ? Number(v) : v;
  return typeof x === "number" && Number.isFinite(x) ? x : 0;
};
const s = (v: unknown): string | undefined =>
  (typeof v === "string" && v ? v : undefined);

/**
 * Durable Store on PostgreSQL. Dedupe is the stream_events primary key
 * (ON CONFLICT DO NOTHING); supporter buckets are upserted in the same
 * transaction, only for real, attributable, non-streak-pending events.
 * Simulated events are stored flagged and never aggregated.
 */
export class PostgresStore implements Store {
  readonly kind = "postgres";
  sessionId = randomUUID();
  constructor(private pool: PgPool) {}

  async init(): Promise<void> {
    await this.pool.query(DDL);
    await this.pool.query(
      "INSERT INTO stream_sessions (id) VALUES ($1) ON CONFLICT (id) DO NOTHING",
      [this.sessionId],
    );
  }

  async startSession(): Promise<string> {
    await this.pool.query(
      "UPDATE stream_sessions SET ended_at = now() WHERE id = $1", [this.sessionId],
    );
    this.sessionId = randomUUID();
    await this.pool.query("INSERT INTO stream_sessions (id) VALUES ($1)", [this.sessionId]);
    return this.sessionId;
  }

  async addEvent(ev: StreamEvent): Promise<boolean> {
    if (!ev.sessionId) ev.sessionId = this.sessionId;
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      let userDbId: number | null = null;
      const platformUserId = ev.userId ?? ev.user.userId ?? ev.username ?? ev.user.username;
      if (platformUserId) {
        const r = await client.query(
          `INSERT INTO users (platform, platform_user_id, username, display_name, avatar_url)
           VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (platform, platform_user_id) DO UPDATE SET
             username = CASE WHEN EXCLUDED.username <> '' THEN EXCLUDED.username ELSE users.username END,
             display_name = CASE WHEN EXCLUDED.display_name <> '' THEN EXCLUDED.display_name ELSE users.display_name END,
             avatar_url = COALESCE(EXCLUDED.avatar_url, users.avatar_url),
             last_seen_at = now()
           RETURNING id`,
          [ev.platform, platformUserId, ev.username ?? "", ev.displayName ?? "", ev.avatarUrl ?? null],
        );
        userDbId = n(r.rows[0]?.id) || null;
      }
      const inserted = await client.query(
        `INSERT INTO stream_events
           (id, platform, type, user_id, occurred_at, simulated, session_id, raw_type,
            gift_id, gift_name, gift_count, gift_coins, gift_image_url, repeat_end, amount, message,
            viewer_count, like_count, total_like_count, follower_count,
            username, display_name, avatar_url, raw)
         VALUES ($1,$2,$3,$4,to_timestamp($5/1000.0),$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,
                 $17,$18,$19,$20,$21,$22,$23,$24)
         ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [
          ev.id, ev.platform, ev.type, userDbId, ev.timestamp, ev.simulated,
          ev.sessionId, ev.rawType ?? null,
          ev.gift?.giftId ?? null, ev.giftName ?? ev.gift?.name ?? null,
          ev.giftCount ?? ev.gift?.count ?? null, ev.giftCoins ?? null,
          ev.giftImageUrl ?? ev.gift?.imageUrl ?? null, ev.gift?.repeatEnd ?? null, ev.amount ?? null,
          ev.message ?? null, ev.viewerCount ?? null, ev.likeCount ?? null,
          ev.totalLikeCount ?? null, ev.followerCount ?? null,
          ev.username ?? null, ev.displayName ?? null, ev.avatarUrl ?? null,
          ev.raw !== undefined ? JSON.stringify(ev.raw) : null,
        ],
      );
      if (!inserted.rows.length) {
        await client.query("ROLLBACK");
        return false; // duplicate id: not stored, not counted, not re-broadcast
      }
      const delta = supporterDelta(ev);
      if (delta && userDbId !== null) {
        await client.query(
          `INSERT INTO supporter_stats
             (user_id, bucket_date, coins, gift_count, event_count, follows, likes, shares, chats, last_event_at)
           VALUES ($1, (to_timestamp($2/1000.0) AT TIME ZONE 'UTC')::date, $3,$4,1,$5,$6,$7,$8, to_timestamp($2/1000.0))
           ON CONFLICT (user_id, bucket_date) DO UPDATE SET
             coins = supporter_stats.coins + EXCLUDED.coins,
             gift_count = supporter_stats.gift_count + EXCLUDED.gift_count,
             event_count = supporter_stats.event_count + 1,
             follows = supporter_stats.follows + EXCLUDED.follows,
             likes = supporter_stats.likes + EXCLUDED.likes,
             shares = supporter_stats.shares + EXCLUDED.shares,
             chats = supporter_stats.chats + EXCLUDED.chats,
             last_event_at = GREATEST(supporter_stats.last_event_at, EXCLUDED.last_event_at)`,
          [userDbId, ev.timestamp, delta.coins, delta.giftCount, delta.follows,
            delta.likes, delta.shares, delta.chats],
        );
      }
      await client.query("COMMIT");
      return true;
    } catch (err) {
      try { await client.query("ROLLBACK"); } catch { /* noop */ }
      throw err;
    } finally {
      client.release();
    }
  }

  async listEvents(limit: number, filter: ListFilter = {}): Promise<StreamEvent[]> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.type) { params.push(filter.type); where.push(`type = $${params.length}`); }
    if (filter.platform) { params.push(filter.platform); where.push(`platform = $${params.length}`); }
    if (filter.simulated !== undefined) {
      params.push(filter.simulated); where.push(`simulated = $${params.length}`);
    }
    params.push(limit);
    const r = await this.pool.query(
      `SELECT id, platform, type, simulated, session_id, raw_type,
              (EXTRACT(EPOCH FROM occurred_at) * 1000)::bigint AS ts,
              gift_id, gift_name, gift_count, gift_coins, gift_image_url,
              amount, message, viewer_count, like_count, total_like_count,
              follower_count, username, display_name, avatar_url
       FROM stream_events
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY occurred_at DESC, created_at DESC
       LIMIT $${params.length}`,
      params,
    );
    return r.rows.map((row) => {
      const ev: StreamEvent = {
        id: String(row.id),
        platform: row.platform as StreamEvent["platform"],
        type: row.type as StreamEvent["type"],
        timestamp: n(row.ts),
        simulated: row.simulated === true,
        user: { platform: row.platform as StreamEvent["platform"] },
      };
      if (s(row.session_id)) ev.sessionId = s(row.session_id);
      if (s(row.raw_type)) ev.rawType = s(row.raw_type);
      if (s(row.username)) { ev.username = s(row.username); ev.user.username = ev.username; }
      if (s(row.display_name)) { ev.displayName = s(row.display_name); ev.user.displayName = ev.displayName; }
      if (s(row.avatar_url)) { ev.avatarUrl = s(row.avatar_url); ev.user.avatarUrl = ev.avatarUrl; }
      if (s(row.gift_name) || row.gift_count !== null) {
        ev.gift = {
          ...(s(row.gift_id) ? { giftId: s(row.gift_id) } : {}),
          ...(s(row.gift_name) ? { name: s(row.gift_name) } : {}),
          ...(row.gift_count !== null ? { count: n(row.gift_count) } : {}),
          ...(s(row.gift_image_url) ? { imageUrl: s(row.gift_image_url) } : {}),
        };
        if (s(row.gift_name)) ev.giftName = s(row.gift_name);
        if (row.gift_count !== null) ev.giftCount = n(row.gift_count);
        if (s(row.gift_image_url)) ev.giftImageUrl = s(row.gift_image_url);
        if (row.gift_coins !== null) ev.giftCoins = n(row.gift_coins);
      }
      if (row.amount !== null) ev.amount = n(row.amount);
      if (s(row.message)) ev.message = s(row.message);
      if (row.viewer_count !== null) ev.viewerCount = n(row.viewer_count);
      if (row.like_count !== null) ev.likeCount = n(row.like_count);
      if (row.total_like_count !== null) ev.totalLikeCount = n(row.total_like_count);
      if (row.follower_count !== null) ev.followerCount = n(row.follower_count);
      return ev;
    });
  }

  async leaderboard(period: Period, metric: Metric, limit: number, now = Date.now()): Promise<LeaderboardEntry[]> {
    const orderCol = metric === "coins" ? "coins" : metric === "giftCount" ? "gift_count"
      : metric === "likes" ? "likes" : "event_count";
    let rows: Record<string, unknown>[];
    if (period === "session") {
      // Session totals derive from real, attributable, non-streak events of
      // this session only — historical periods use supporter_stats buckets.
      const r = await this.pool.query(
        `SELECT u.platform, u.platform_user_id, u.username, u.display_name, u.avatar_url,
                COALESCE(SUM(CASE WHEN e.type='gift' THEN COALESCE(e.amount, e.gift_coins, 0) ELSE 0 END),0) AS coins,
                COALESCE(SUM(CASE WHEN e.type='gift' THEN COALESCE(e.gift_count,0) ELSE 0 END),0) AS gift_count,
                COUNT(*) AS event_count,
                COALESCE(SUM(CASE WHEN e.type IN ('follow','subscribe') THEN 1 ELSE 0 END),0) AS follows,
                COALESCE(SUM(CASE WHEN e.type='like' THEN COALESCE(e.like_count, e.amount, 0) ELSE 0 END),0) AS likes,
                COALESCE(SUM(CASE WHEN e.type='share' THEN 1 ELSE 0 END),0) AS shares,
                COALESCE(SUM(CASE WHEN e.type='chat' THEN 1 ELSE 0 END),0) AS chats,
                (EXTRACT(EPOCH FROM MAX(e.occurred_at)) * 1000)::bigint AS last_event_at
         FROM stream_events e JOIN users u ON u.id = e.user_id
         WHERE e.session_id = $1 AND e.simulated = FALSE
           AND COALESCE(e.raw_type,'') <> 'envelope'
           AND e.type <> 'viewerCount'
           AND NOT (e.type = 'gift' AND e.repeat_end = FALSE)
         GROUP BY u.id
         ORDER BY ${orderCol} DESC, coins DESC, last_event_at DESC
         LIMIT $2`,
        [this.sessionId, limit],
      );
      rows = r.rows;
    } else {
      const startDate = new Date(periodStart(period, now)).toISOString().slice(0, 10);
      const r = await this.pool.query(
        `SELECT u.platform, u.platform_user_id, u.username, u.display_name, u.avatar_url,
                SUM(st.coins) AS coins, SUM(st.gift_count) AS gift_count,
                SUM(st.event_count) AS event_count, SUM(st.follows) AS follows,
                SUM(st.likes) AS likes, SUM(st.shares) AS shares, SUM(st.chats) AS chats,
                (EXTRACT(EPOCH FROM MAX(st.last_event_at)) * 1000)::bigint AS last_event_at
         FROM supporter_stats st JOIN users u ON u.id = st.user_id
         WHERE st.bucket_date >= $1::date
         GROUP BY u.id
         ORDER BY ${orderCol} DESC, coins DESC, last_event_at DESC
         LIMIT $2`,
        [startDate, limit],
      );
      rows = r.rows;
    }
    return rows
      .map((row) => ({
        platform: String(row.platform),
        userId: String(row.platform_user_id),
        username: s(row.username) ?? "",
        ...(s(row.display_name) ? { displayName: s(row.display_name) } : {}),
        ...(s(row.avatar_url) ? { avatarUrl: s(row.avatar_url) } : {}),
        coins: n(row.coins), giftCount: n(row.gift_count),
        eventCount: n(row.event_count), follows: n(row.follows),
        likes: n(row.likes), shares: n(row.shares), chats: n(row.chats),
        lastEventAt: n(row.last_event_at),
      }))
      .filter((e) => (metric === "coins" ? e.coins : metric === "giftCount" ? e.giftCount
        : metric === "likes" ? e.likes : e.eventCount) > 0);
  }

  async size(): Promise<number> {
    const r = await this.pool.query("SELECT COUNT(*) AS c FROM stream_events");
    return n(r.rows[0]?.c);
  }
}

/**
 * Build a PostgresStore from DATABASE_URL, or null when unset/unavailable.
 * Never throws: the server must keep running on the in-memory fallback.
 */
export async function createPostgresStore(
  databaseUrl: string | undefined,
  logger: Pick<Console, "log" | "error"> = console,
): Promise<PostgresStore | null> {
  if (!databaseUrl) return null;
  try {
    // Optional dependency: present only when the operator installed it.
    const pg = await import("pg").catch(() => null);
    if (!pg) {
      logger.error("[server] DATABASE_URL set but optional 'pg' package is not installed; using in-memory store");
      return null;
    }
    const pool = new pg.Pool({
      connectionString: databaseUrl,
      max: 5,
      connectionTimeoutMillis: 5000,
    }) as unknown as PgPool;
    const store = new PostgresStore(pool);
    await store.init();
    logger.log("[server] PostgreSQL store ready (durable)");
    return store;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.error(`[server] PostgreSQL unavailable (${msg.slice(0, 200)}); using in-memory store`);
    return null;
  }
}
