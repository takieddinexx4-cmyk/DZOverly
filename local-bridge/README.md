# DZOverlay bridge (local + hosted)

Node service forwarding real TikTok LIVE events (follow / like / gift /
join / share / chat) to DZOverlay widgets over Socket.IO, with REST
status/control endpoints. Two modes, same code:

- **Local** (default): `http://127.0.0.1:4000` on the streamer's PC.
- **Hosted**: a permanent HTTPS service. The process speaks plain
  HTTP/WebSocket; the platform (Render / Docker host / cPanel Passenger)
  terminates TLS in front of it. Deployment files: `Dockerfile` +
  `.dockerignore` here, `../render.yaml` (rootDir `local-bridge`),
  `app.js` as the cPanel/Passenger startup file.

**Rooms:** one Socket.IO room per TikTok username (case-insensitive) and
**one shared TikTok connection per room**, however many clients joined.
A client joins with `connect_tiktok {username}` (legacy name) or
`join_room {username}` and receives only that room's status/events.
Joining an already connecting/connected/offline-polling room is a no-op
for TikTok. `disconnect_tiktok` leaves the room; the TikTok connection
ends only when the last member leaves (transport drops get an
empty-room grace period, default 60s, so OBS reloads rejoin the same
connection). Abuse limits cap rooms, clients per room, sockets per IP,
rooms per socket, and connect/join/HTTP attempt rates (see
`.env.example`).

**Honest status:** TikTok access uses the unofficial third-party
`tiktok-live-connector` package (pinned 2.5.0; verified as the latest on
npm 2026-12-09; requires Node ≥20). There is **no official TikTok LIVE
events API** for third parties. Connection is by public `@username` only
— no TikTok password. The connector (and its sign service) can break or
be rate-limited at any time; the bridge reports that as `AUTH_ERROR` /
`RATE_LIMITED` / `CONNECTION_ERROR` instead of pretending to be live.
`isLive` is true only after the connector confirms the room connection.
Tested locally with a synthetic fake connector and offline/error paths —
**not** against a real live TikTok room, and not yet on a real
Render/cPanel deployment.

The bridge forwards only values TikTok actually supplied: optional event
fields are absent when unknown, an anonymous like is never attributed to
a person, and gift-streak steps (`repeatEnd:false`) are emitted but never
counted in supporter totals (only the final cumulative event counts).
The bridge never generates simulated events (`simulated:false` on every
event/status); simulation lives only in the frontend, labelled and
counted separately, and is excluded from supporter aggregates.

## Run locally

```bash
cd local-bridge
npm install
npm start            # http://127.0.0.1:4000
npm test             # backend bridge tests (synthetic connector)
```

On Windows, `start-windows.bat` does the same.

## Deploy hosted

- **Render:** `../render.yaml` blueprint (rootDir `local-bridge`,
  `npm ci --omit=dev`, `npm start`, health check `/health`). Render
  injects `PORT`, terminates HTTPS, and the blueprint sets
  `HOST=0.0.0.0`, `TRUST_PROXY=1`, `ALLOWED_ORIGINS`, and limits.
  Set `TIKTOK_SIGN_API_KEY` in the dashboard if needed (never commit it).
- **Docker:** `docker build -t dzoverlay-bridge local-bridge` then run
  with `-e PORT=4000` (image defaults `HOST=0.0.0.0`, non-root user,
  `/health` healthcheck). Put it behind your HTTPS reverse proxy.
- **cPanel/Passenger:** "Setup Node.js App" with application root =
  `local-bridge`, startup file = `app.js`. Passenger sets `PORT` to a
  unix-socket path (non-numeric) and the bridge listens on that socket;
  cPanel/Apache terminates HTTPS. Set env vars in the cPanel app config.

Config is via process env (see `.env.example`): `PORT` (numeric TCP port
or Passenger unix-socket path; default 4000), `HOST` (default
`127.0.0.1`; hosted = `0.0.0.0`), `ALLOWED_ORIGINS` (extra exact CORS
origins added to the defaults `https://dzoverly.online` + www +
localhost/127.0.0.1 any port for development; never `*`), `TRUST_PROXY`,
room/client/rate limits, `TIKTOK_SIGN_API_KEY` (optional),
reconnect/heartbeat tuning. No secrets in code.

## HTTP API (JSON)

All GETs accept `?username=` to address one room; without it they act on
the sole active room (legacy local behavior), or return an aggregate
with a `rooms` array when several rooms are active.

| Route | Description |
|---|---|
| `GET /health` | `{ok, service, state, status(legacy), isLive, username, rooms[], roomCount, socketClients, uptimeSeconds}` — `isLive` only when a room is confirmed live |
| `GET /status`, `GET /api/connection` | Connection status (below); unknown username → `DISCONNECTED`, `exists:false`, `isLive:false` |
| `GET /api/diagnostics` | Status + connector info, limits, counters, per-room diagnostics, supporter tops |
| `GET /api/supporters?username=&period=session\|daily\|weekly\|monthly\|all&metric=coins` | Real-event supporter ranking (`top` = session, `all-time` = all) |
| `POST /api/connect {username}` | Create/keep that room's connection → `202 {ok, connection}`; invalid username → `400`; room limit → `429` |
| `POST /api/disconnect {username?}` | Force-drop that room (username required when 2+ rooms) |
| `POST /api/reconnect {username?}` | Force fresh attempt (last username if omitted; per-room cooldown applies) |

POSTs are rate-limited per IP (default 60/min), GETs at 600/min
(`/health` exempt for platform health checks). Username validation
strips `@`/whitespace, then requires `[A-Za-z0-9][A-Za-z0-9._]{0,63}`.

Connection status shape (unchanged fields plus `room`/`clients`):

```json
{ "state": "TIKTOK_CONNECTED", "status": "TIKTOK_CONNECTED",
  "legacyStatus": "connected", "isLive": true, "username": "someone",
  "room": "someone", "clients": 3, "simulated": false,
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
actually known. Historical supporter buckets per streamer are kept in
memory for the process lifetime only — durable history is `server/`'s
job. Note there is no auth on the control endpoints (anyone who can
reach the bridge can ask it to join/leave a public room); the rate and
room limits bound that abuse, and CORS restricts browser origins.

## Socket.IO

- client → `connect_tiktok {username}` (join room + ensure connection;
  ack supported), `join_room {username, connect?}` (`connect:false` =
  subscribe to status/events without starting a TikTok connection),
  `leave_room {username?}` (grace-period teardown if emptied),
  `disconnect_tiktok {username?}` (leave; immediate teardown if emptied)
- server → `connection_status` (same shape as `GET /api/connection`,
  emitted to room members on every change and on heartbeat),
  `stream_event` (unified event below). Legacy names `bridge_status` /
  `tiktok_event` carry the same payloads for older clients — **clients
  listening to both names must dedupe by event `id`**.
- Legacy compat: while exactly one room exists, a socket that has never
  joined a room still receives that room's status/events (old local
  client). With 2+ rooms, isolation is strict.

Unified event (optional fields only when TikTok supplied them;
`room`/`streamerUsername` identify the streamer room, `username` is the
actor):

```json
{ "id": "tiktok-123456", "platform": "tiktok", "type": "gift",
  "timestamp": 1735689600000, "simulated": false,
  "room": "someone", "streamerUsername": "someone",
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
Duplicate platform message ids are dropped per room (`eventsReceived`
counts raw, `eventsProcessed` counts emitted).
