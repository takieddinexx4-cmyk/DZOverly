# DZOverlay server

Node + TypeScript backend (runtime dependency: `socket.io`, optional
`pg`; HTTP via `node:http`, no Express). It accepts normalized stream
events from a trusted producer (local bridge / platform connector),
broadcasts them to overlay clients over Socket.IO, and serves recent
events + supporter leaderboards.

## Honest status

- **Default storage is in-memory** (`InMemoryStore`): ring buffer
  (`EVENT_BUFFER_SIZE`, default 5000) + per-day supporter buckets.
  **Data is lost on restart/redeploy**; multiple instances diverge.
- **PostgreSQL is wired** (`src/postgres.ts`, `PostgresStore`): set
  `DATABASE_URL` and install the optional `pg` dependency; tables are
  created idempotently on startup (equivalent to
  `migrations/001_init.sql` + `002_live_connection.sql`). Event insert +
  supporter-bucket upsert run in one transaction; dedupe is the
  `stream_events` primary key. If `DATABASE_URL` is unset, `pg` is
  missing, or the DB is unreachable, the server **falls back to
  in-memory** and says so in `GET /health` (`persistence` field:
  `postgres` | `memory` | `memory-fallback …`). Verified locally with a
  fake-pool unit test and the in-memory path — **not** against a real
  PostgreSQL instance (none was available in the test environment).
- **Redis is not used.** Multi-instance Socket.IO needs the Redis
  adapter + Postgres; rate limiting is per-instance in-memory.
- Simulated events are stored flagged (`simulated:true`), excluded from
  supporter totals, and hidden from `GET /api/events` unless requested.
  Gift-streak steps (`gift.repeatEnd:false`) and envelope pool values
  never count toward supporters; anonymous events are never attributed.

## Run

```bash
cd server
npm install          # includes optional pg
npm run build
API_KEY='a-long-random-secret' npm start
# durable:
DATABASE_URL='postgres://…' API_KEY='…' npm start
# dev shortcut (no key):
ALLOW_UNAUTHENTICATED_WRITES=true npm run dev
npm test             # builds, then node:test unit tests
```

Config (env): `PORT` (3001), `HOST`, `NODE_ENV`, `ALLOWED_ORIGINS`,
`API_KEY`/`API_KEYS`, `ALLOW_UNAUTHENTICATED_WRITES` (dev only),
`DATABASE_URL`, `EVENT_BUFFER_SIZE`, `RATE_LIMIT_WINDOW_MS`,
`RATE_LIMIT_MAX` (300/min/IP), `WRITE_RATE_LIMIT_MAX` (120/min/IP),
`INCLUDE_RAW=true`, `TRUST_PROXY=true` (only behind a proxy you control).
Secrets come from env only — never commit real values.

### CORS & auth

- `ALLOWED_ORIGINS` is an exact-origin allowlist for REST + Socket.IO.
  Default: `https://dzoverly.online` (+www), plus localhost dev origins
  outside production. **No wildcard fallback.**
- Writes require `x-api-key` or `Authorization: Bearer` (timing-safe).
  No key configured → writes `503` (fail closed) unless the dev escape
  hatch is on. Never put the API key in the public frontend.

## API

| Route | Description |
|---|---|
| `GET /health` | `{ok, status, store, persistence, sessionId, bufferedEvents, uptimeSeconds}` |
| `GET /api/diagnostics` | Store/persistence, socket clients, origins, auth mode |
| `POST /api/events` (auth) | One event / array / `{events:[...]}` (max 100, ≤256 KB). Validates type/platform, dedupes by `id`. `201 {ok, accepted, duplicates, events}` — duplicates are not re-stored, re-counted, or re-broadcast |
| `POST /api/session/start` (auth) | Start a new supporter session (historical periods unaffected) |
| `GET /api/events?limit=50&type=&platform=&simulated=false\|true\|all` | Newest first; real only by default |
| `GET /api/supporters?period=session\|daily\|weekly\|monthly\|all&metric=coins\|giftCount\|count\|likes` | Supporter ranking (`top`=session, `all-time`=all) |
| `GET /api/leaderboard` | Alias of `/api/supporters` |

Socket.IO: server emits `connected` on connect, then each newly accepted
event as **`stream_event`** and legacy **`tiktok_event`** (same payload —
clients listening to both must dedupe by `id`). Clients cannot inject
events over the socket.

Unified event (optional fields only when supplied; nothing invented):

```json
{ "id": "evt-1", "platform": "tiktok", "type": "gift", "timestamp": 1735689600000,
  "simulated": false, "userId": "42", "username": "sara", "displayName": "Sara",
  "avatarUrl": "https://…", "giftName": "Rose", "giftCount": 3, "giftCoins": 90,
  "user": { "platform": "tiktok", "userId": "42", "username": "sara" },
  "gift": { "name": "Rose", "count": 3, "coins": 30, "repeatEnd": true },
  "amount": 90 }
```

`gift.coins` = per-gift value; `giftCoins`/`amount` = event total.
Periods are UTC: session = current session, daily = today, weekly =
from Monday, monthly = from the 1st, all = all-time. Only positive
metric entries are returned.

## Deploy

Any Node ≥20 host. Build `npm ci && npm run build`, start `npm start`,
set `NODE_ENV=production`, `API_KEY`, `ALLOWED_ORIGINS`, and
`DATABASE_URL` for durability. GitHub Pages cannot run this server.
