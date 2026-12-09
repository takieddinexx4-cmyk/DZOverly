# DZOverlay — Project Audit (2026-12-09)

Baseline: React 18 + TypeScript + Vite + Tailwind + Framer Motion + Zustand +
socket.io-client. ~74 files, ~9.7k LOC in `src/` + `local-bridge/`.
`npm install && npm run build` passed before changes (692 kB JS bundle,
chunk-size warning only). Original ZIP backed up outside the repo.

## What already worked (preserved)
- Dashboard, Google auth, settings, pricing, TTS, OBS widget/scene URLs,
  Arabic RTL / English / French i18n, widget library (109 templates at audit time; since purged — see docs/widgets/REBUILD-PLAN.md),
  Studio modal, local TikTok bridge (socket.io + tiktok-live-connector).

## Gaps found
1. Bridge dropped avatars/userIds/gift ids — only `uniqueId`/`nickname`
   reached widgets, so real profile pictures were impossible.
2. No normalized event model; every widget consumed ad-hoc payloads.
3. OBS library view substituted the streamer's/default name and invented
   sample leaderboard names in live output.
4. No dedupe / gift-streak / queue handling; duplicate gift animations possible.
5. (Historical, since purged) 109 templates, 8 collections; reference designs (Royal Gold, Ice Dragon,
   Purple Neon, Pink Love, Phoenix, …) not represented as collections.
6. No backend, no persistence for supporter stats (localStorage only),
   no tests, no capability documentation for platform APIs.
7. `useLiveBridge` gave up reconnecting after 5 attempts (bad for OBS).

## Fixes in this pass
See CHANGELOG.md. Remaining gaps are listed honestly there and in
docs/INTEGRATIONS.md (Twitch/YouTube/Kick need credentials + live testing;
PostgreSQL/Redis are schema/interface, not wired; TikTok route is an
unofficial third-party connector).
