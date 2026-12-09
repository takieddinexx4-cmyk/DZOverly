# Deployment

## Frontend (GitHub Pages — unchanged)
`npm run build` → `dist/` (relative base `./`, hash routing). Existing
`.github/workflows/deploy.yml` flow still applies. No secrets in frontend.

## TikTok bridge — local (`local-bridge/`)
Runs on the streamer's PC:
```bash
cd local-bridge && npm install && node index.js   # http://localhost:4000
```
Health check: `GET http://localhost:4000/health` → `{ ok, username,
status, uptime }`. The client sends `connect_tiktok { username }`;
the bridge keeps one TikTok connection and emits `bridge_status`
(`idle|connecting|connected|offline|error`) and normalized
`tiktok_event` payloads (follow/like/gift/join/share/chat with the
real actor's avatar/name/userId and real gift data). An offline room
reports `offline` honestly instead of pretending to be live.
OBS Browser Sources point at the deployed site, e.g.
`https://yourname.github.io/DZOverlay/#/widgets/lib/royalGold-gift?user=<tiktok>`
(transparent background, independent URL per widget; `#/scene` for scenes).

## Backend (server/)
Node + TypeScript + Socket.IO + REST. See `server/README.md`.
```bash
cd server && npm install && npm run build
PORT=4100 NODE_ENV=production API_KEY=<secret> \
  ALLOWED_ORIGINS=https://yourname.github.io npm start
```
- CORS is an exact allowlist; production with no `ALLOWED_ORIGINS`
  denies cross-origin (no wildcard).
- Writes need `x-api-key` (timing-safe check). Never put the key in frontend.
- Default store is in-memory (data lost on restart). PostgreSQL schema is
  in `server/migrations/001_init.sql`; wiring a `PostgresStore` behind the
  existing `Store` interface is the next step. Redis: see server README
  (Socket.IO adapter notes) — not required for single-instance.
- Deploy anywhere Node runs; put HTTPS in front (reverse proxy) —
  OBS/browser mixed-content rules require wss/https when the frontend
  is served over https, except localhost bridge use.
