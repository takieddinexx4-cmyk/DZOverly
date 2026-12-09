# Live Connection — how DZOverlay connects (frontend)

Honest scope first: the TikTok LIVE connector is **unofficial**
(third-party `tiktok-live-connector` in `local-bridge/`). There is no
official TikTok LIVE events API for third parties. Connection is by
public `@username` of a live room, no password. It can break whenever
TikTok or the signing service changes. **No live TikTok test is claimed
by the frontend work** — verify against your own live room.

## Architecture

```
TikTok LIVE room
  └─ local-bridge (your PC, default http://localhost:4000)
       GET  /health /status /api/connection /api/diagnostics
       POST /api/connect /api/disconnect /api/reconnect
       Socket.IO: client → connect_tiktok {username}, disconnect_tiktok
                  server → connection_status {...}, stream_event {...}
  └─ Browser: central Connection Manager (one socket per tab)
       dashboard · Live Room · Diagnostics · OBS/TikTok Studio widgets
```

States: `DISCONNECTED`, `BRIDGE_OFFLINE`, `BRIDGE_CONNECTED`,
`CONNECTING`, `TIKTOK_OFFLINE`, `TIKTOK_CONNECTED`, `RECONNECTING`,
`CONNECTION_ERROR`, `AUTH_ERROR`, `RATE_LIMITED`.
**"Connected" is shown only in `TIKTOK_CONNECTED`** — a reachable bridge
or socket is not a TikTok connection.

Connect flow (dashboard Connect button / OBS widget auto-connect):
clean username (`@`/spaces/profile URL stripped) → `GET {bridge}/health`
→ Socket.IO connect → emit `connect_tiktok {username}` → wait for the
bridge's `connection_status`. Disconnect emits `disconnect_tiktok` and
`POST /api/disconnect`; Reconnect posts `/api/reconnect` and runs a
fresh health/socket cycle. Duplicate connects to the same target are
ignored while connecting/connected.

## Bridge URL rules (important)

- Default bridge: `http://localhost:4000`.
- A **public origin never auto-connects to localhost**. Automatic
  connection (OBS widget load) requires an explicitly configured bridge:
  1. Bridge URL saved in **Account → Bridge** (or the Connection panel), or
  2. `VITE_BRIDGE_URL` at build time, or
  3. a `bridge=` parameter carried in the OBS link (added automatically
     to copied links once the bridge is configured in settings), or
  4. a local origin (dev server on localhost).
- Pressing **Connect** in the dashboard is an explicit user action and
  may use the localhost default.
- **Mixed content:** an HTTPS page calling an `http://` bridge on a
  non-localhost host is blocked by the browser. `http://localhost` from
  HTTPS is treated as potentially trustworthy by some browsers, but
  Private Network Access policies in OBS / TikTok Studio / browsers may
  still block it. If events do not arrive, either serve the overlay
  locally over http, or put the bridge behind HTTPS and configure that
  `https://…` URL in settings (it is then carried in OBS links).

## OBS / TikTok LIVE Studio links

All links are standalone HashRouter URLs (static hosting, survive
reload, no dashboard needed), transparent background, with a clear
waiting state when there is no connection/event yet — never fake data.

```
https://dzoverly.online/#/widgets/lib/dz01-ice-dragon-follow?uid=<uid>&user=<tiktok-username>&fs=15&…&bridge=http%3A%2F%2Flocalhost%3A4000
https://dzoverly.online/#/widgets/lib/dz06-live-ranking-bars?uid=<uid>&user=<tiktok-username>&metric=giftValue
https://dzoverly.online/#/widgets/<classic-type>?uid=<uid>&user=<tiktok-username>
https://dzoverly.online/#/scene?id=main-scene&uid=<uid>&user=<tiktok-username>&items=<layout>
```

- `uid` — account id; `user` — TikTok username (without it, no live
  events); widget settings travel as extra params so they apply in a
  separate OBS/Studio browser profile; scene layout travels in `items=`.
- `bridge=` appears **only** when a bridge URL was explicitly configured.
- Every copy button sits next to **Validate / Test / Preview /
  Connection** actions: validate checks the route and parameters, test
  additionally probes `GET {bridge}/health` (reachability only — it
  does not prove TikTok is connected), preview opens the standalone
  overlay, connection reports the current state.
- In OBS: add a **Browser Source** with the copied URL. In TikTok LIVE
  Studio: add a web/browser source with the same URL. Compatibility
  inside Studio itself cannot be proven from the dashboard — test the
  link inside Studio (Diagnostics says this plainly as N/A).

## Real vs simulated

- Statistics, supporters, rankings, Live Room monitoring and Events use
  **real session events only**. Missing information shows
  **Not Available**; nothing is invented or seeded.
- Simulator/test buttons send events flagged `simulated: true`, labelled
  **SIMULATED** in the dashboard and on OBS widgets. They never affect
  real counters, supporters, rankings or TTS speech.
- Session aggregates live in the tab's memory; durable history is the
  backend's job.

## Diagnostics

`#/diagnostics` runs browser-side checks (frontend, bridge endpoints,
socket, connector, username, room, events, normalization, broadcast,
widget rendering, OBS URL, TikTok Studio compatibility, database,
reconnection), each labelled **REAL** (measured now), **SYNTHETIC /
FIXTURE** (local test data — never proof of a real connection), or
**N/A** (cannot be verified from the browser).
