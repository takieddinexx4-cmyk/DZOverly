# DZOverlay local bridge

Local Node service on the streamer's PC (default `http://127.0.0.1:4000`)
forwarding real TikTok LIVE events (follow / like / gift / join / share /
chat) to DZOverlay widgets over Socket.IO, with REST status/control
endpoints.

**Honest status:** TikTok access uses the unofficial third-party
`tiktok-live-connector` package (2.5.0, the latest on npm when checked
2026-12-09). There is **no official TikTok LIVE events API** for third
parties. Connection is by public `@username` only — no TikTok password.
The connector (and its sign service) can break or be rate-limited at any
time; the bridge reports that as `AUTH_ERROR` / `RATE_LIMITED` /
`CONNECTION_ERROR` instead of pretending to be live. `isLive` is true
only after the connector confirms the room connection. This rebuild was
tested locally with a synthetic fake connector and offline/error paths —
**not** against a real live TikTok room.

The bridge forwards only values TikTok actually supplied: optional event
fields are absent when unknown, an anonymous like is never attributed to
a person, and gift-streak steps (`repeatEnd:false`) are emitted but never
counted in supporter totals (only the final cumulative event counts).

## Run

```bash
cd local-bridge
npm install
npm start            # http://127.0.0.1:4000
npm test             # backend bridge tests (synthetic connector)
```

On Windows, `start-windows.bat` does the same. Config is via process env
(see `.env.example`): `PORT`, `HOST` (default `127.0.0.1`; set `0.0.0.0`
only for LAN OBS), `ALLOWED_ORIGINS` (CORS allowlist; default localhost
any port + `https://dzoverly.online`), `TIKTOK_SIGN_API_KEY` (optional),
reconnect/heartbeat/rate-limit tuning. No secrets in code.

## HTTP API (JSON)

| Route | Description |
|---|---|
| `GET /health` | `{ok, service, state, status(legacy), isLive, username, uptimeSeconds}` |
| `GET /status`, `GET /api/connection` | Connection status (below) |
| `GET /api/diagnostics` | Status + connector info, counters, recent errors, supporter tops |
| `GET /api/supporters?period=session\|daily\|weekly\|monthly\|all&metric=coins` | Real-event supporter ranking (`top` = session, `all-time` = all) |
| `POST /api/connect {username}` | Start/keep connection → `202 {ok, connection}`; invalid username → `400` |
| `POST /api/disconnect` | Drop TikTok connection, cancel retries |
| `POST /api/reconnect {username?}` | Force fresh attempt (current/last username if omitted) |

POSTs are rate-limited per IP (default 60/min). Username validation
strips `@`/whitespace, then requires `[A-Za-z0-9][A-Za-z0-9._]{0,63}`.

Connection status shape:

```json
{ "state": "TIKTOK_CONNECTED", "status": "TIKTOK_CONNECTED",
  "legacyStatus": "connected", "isLive": true, "username": "someone",
  "connectedAt": 1735689600000, "lastEventAt": 1735689605000,
  "lastEventType": "gift", "eventsReceived": 42, "eventsProcessed": 41,
  "errors": 1, "reconnectAttempts": 0, "viewers": 128, "totalLikes": 9001,
  "lastError": {"code": "OFFLINE", "message": "…", "at": 1735689500000},
  "timestamp": 1735689606000 }
```

States: `DISCONNECTED`, `BRIDGE_CONNECTED` (socket client present, no
TikTok), `CONNECTING`, `TIKTOK_OFFLINE` (polls in background with
backoff until live/disconnect), `TIKTOK_CONNECTED`, `RECONNECTING`
(exponential backoff + jitter, capped attempts), `CONNECTION_ERROR`,
`AUTH_ERROR` (no blind retry), `RATE_LIMITED` (longer backoff).
`viewers`/`totalLikes`/`nextReconnectAt`/`lastError` appear only when
actually known. One TikTok connection at a time; connecting the same
account again is a no-op, a different account replaces it and resets the
session (historical supporter buckets per streamer are kept in memory
for the process lifetime only — durable history is `server/`'s job).

## Socket.IO

- client → `connect_tiktok {username}` (ack supported),
  `disconnect_tiktok`
- server → `connection_status` (same shape as `GET /api/connection`,
  emitted on every change and on heartbeat), `stream_event` (unified
  event below). Legacy names `bridge_status` / `tiktok_event` carry the
  same payloads for older clients — **clients listening to both names
  must dedupe by event `id`**.

Unified event (optional fields only when TikTok supplied them):

```json
{ "id": "tiktok-123456", "platform": "tiktok", "type": "gift",
  "timestamp": 1735689600000, "simulated": false,
  "userId": "42", "username": "sara", "displayName": "Sara",
  "avatarUrl": "https://…", "giftName": "Rose", "giftCount": 3,
  "giftCoins": 3, "giftImageUrl": "https://…", "amount": 3,
  "user": {"platform": "tiktok", "userId": "42", "username": "sara"},
  "gift": {"name": "Rose", "count": 3, "coins": 1, "repeatEnd": true} }
```

Types: `like`, `follow`, `gift`, `chat`, `share`, `join`, `member`
(TikTok `member` is emitted as `join` with `rawType:"member"`;
`envelope` as `gift` with `rawType:"envelope"` and no coin attribution).
`gift.coins` is the per-gift value; `giftCoins`/`amount` are the event
total. Likes carry `likeCount`/`totalLikeCount` when supplied.
Duplicate platform message ids are dropped (`eventsReceived` counts raw,
`eventsProcessed` counts emitted).
