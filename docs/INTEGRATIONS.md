# Platform Integrations — Capability Matrix

Legend: **official** = platform's own API · **third-party** = community
connector (may break, check ToS) · **unavailable** = no supported route.
Nothing below is claimed working without live testing with real credentials.
Source of truth in code: `src/engine/providers.ts` (`CAPABILITY_MATRIX`).

## TikTok LIVE — third-party (wired, not live-verified here)
- Route: `local-bridge/` (Node + `tiktok-live-connector`, unofficial).
  There is no official TikTok LIVE events API for third parties.
- Events forwarded: gift (giftId/name/count/coins/repeatEnd/image), follow,
  like, chat, share, join, viewerCount, envelope — each with normalized
  `user {userId, username, displayName, avatarUrl}` taken from
  `profilePictureUrl` etc. when TikTok's payload supplies them.
- No password is used; connection is by public `@username` of a live room.
- Must be verified against a real live room by the streamer; field
  availability depends on TikTok's payload and connector version.

## Twitch — official API exists, NOT wired (needs credentials)
- EventSub: follow, subscribe/gift subs, cheer (bits), chat, raid.
- Needs: Twitch developer app (client id/secret, server-side only),
  OAuth from the broadcaster with the required scopes, a public HTTPS
  webhook endpoint or EventSub WebSocket session on the backend.
- Profile pictures: Helix `GET /users` (`profile_image_url`).

## YouTube LIVE — official API exists, NOT wired (needs credentials)
- Data API v3 `liveChatMessages`: chat, Super Chat, Super Stickers,
  new member (newSponsorEvent). Needs Google OAuth + API quota.
- New-subscriber real-time events: **unavailable** via API.
- Channel avatars: `channels.list` thumbnails.

## Kick — no verified official route, NOT wired
- No stable official public events API verified at time of writing;
  unofficial websocket routes exist and may break. Follow/gift: unavailable
  via supported routes.

## Simulator
`src/engine/simulator.ts` — development only, every event flagged
`simulated: true`, labelled SIMULATED in Studio/Events/OBS preview.
