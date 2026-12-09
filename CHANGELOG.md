# Changelog

## Rollback to DZ-17 completion state — 2026-12-09
- Project reverted to the state at DZ-17 completion: the later link
  rework and cloud-bridge/deployment changes were undone (local bridge
  on port 4000 only). Not live-tested.

## DZ-17 Like Alert + series complete — 2026-12-09
### Added
- DZ-17 Like Alert (`dz17-like-alert`): original glossy 3D neon-rose
  frame with empty dark glass banner, glowing red neon heart-dip top
  edge, red/pink roses (left/bottom/right wreath), floating neon
  hearts and empty neon-rimmed circular avatar ring (no
  text/people/logos baked in), blueprint-driven single 2.4s heartbeat
  rhythm (neon heart + avatar ring double-thump -> roses glow in
  sequence -> hearts rise -> neon energy travels the measured top edge
  into the avatar ring). Shows the real like sender avatar, name and
  @username with «أرسل لك إعجابًا» (configurable in the studio, travels
  as `like=` in the OBS URL) and the real accumulated like count when
  supplied; likes are coalesced by the engine and the coalesced count
  raises intensity progressively (blueprint likeLevels); in OBS only a
  real like event shows its sender; simulator +Like labelled
  SIMULATED. Library count = 17 (DZ-01…DZ-17 complete); roadmap empty.
  Every library card has an explicit «تعديل / Edit» button opening any
  chosen model (incl. DZ-06) in the Studio. Not live-tested yet.

## DZ-16 Pink Love Follower — 2026-12-09
### Added
- DZ-16 Pink Love Follower (`dz16-pink-love-follower`): original glossy
  3D pink-love frame with empty dark-pink glass banner, iridescent
  soap-bubble rim, pink roses (left/bottom/avatar ring), three
  iridescent butterflies and empty bubble-glass circular avatar ring
  (no text/people/logos baked in), blueprint-driven single 3.6s
  pink-love rhythm (roses glow in sequence -> butterflies flutter up
  from the flowers -> bubbles rise -> iridescent energy travels the
  measured bubble rim into the avatar ring). Shows the real follower
  avatar, name and @username with «أصبح متابعًا لك» (configurable in
  the studio, travels as `follow=` in the OBS URL); in OBS only a real
  follow event shows its user, other events never replace the
  follower; simulator +Follow labelled SIMULATED. Library count = 16;
  DZ-16 removed from the roadmap. Not live-tested yet.

## DZ-15 Royal Gold Member — 2026-12-09
### Added
- DZ-15 Royal Gold Member (`dz15-royal-gold-member`): original glossy
  3D black-luxury frame with empty black marble glass banner, polished
  gold border, gold laurel branches, regal gold crown with amber gems,
  ribbon bow and empty gold circular avatar ring (no text/people/logos
  baked in), blueprint-driven single 3.6s royal rhythm (laurel leaves
  illuminate in sequence -> crown activates -> metallic light travels
  the measured banner border into the avatar ring). Shows the real
  member/subscriber avatar, name and @username with «عضو ملكي» /
  «شكرًا لدعمك» (both configurable in the studio, travel as
  `member=`/`thanks=` in the OBS URL); in OBS only a real
  subscribe/member event shows its user, other events never replace
  the member; simulator +VIP/+Member labelled SIMULATED. Library
  count = 15; DZ-15 removed from the roadmap. Not live-tested yet.

## DZ-14 Phoenix Join — 2026-12-09
### Added
- DZ-14 Phoenix Join (`dz14-phoenix-join`): original glossy 3D phoenix
  with two layered fiery feather wings spread about shoulder joints,
  head crest, flame crest, empty dark smoky glass banner and empty
  fiery gold circular avatar ring (no text/people/logos baked in),
  blueprint-driven single 3.2s phoenix breath (wings expand together
  -> head lifts -> flames flicker on the same beat -> embers activate
  feathers->avatar -> molten energy travels the measured banner rim
  into the avatar ring). Shows the real joining viewer's avatar,
  name and @username with «انضم إلى البث» (join message configurable
  in the studio, travels as `join=` in the OBS URL); in OBS only a
  real join/member event shows its user, other events never replace
  the joiner; simulator +Join is labelled SIMULATED. Library count =
  14; DZ-14 removed from the roadmap. Not live-tested yet.

## DZ-13 Gaming HUD — 2026-12-09
### Added
- DZ-13 Gaming HUD (`dz13-gaming-hud`): original glossy 3D cyberpunk
  cat-ear gaming headphones (left) + empty neon-ring avatar slot +
  angular dark violet glass HUD banner with three empty plates (no
  text/people/logos baked in), blueprint-driven single 2.4s gaming
  beat (left cat ear glows -> right cat ear answers -> both ear cups
  pulse together like bass -> neon circuit energy travels the measured
  banner outline and avatar ring). Shows the configured streamer's
  name/@handle, game and status only (`name=`/`handle=`/`game=`/
  `status=` in the OBS URL, `?user=` handle fallback; avatar ring =
  streamer initial, never a viewer avatar); live mode unconfigured
  shows empty plates with a setup hint, preview identity is labelled
  SIMULATED; real events only pulse/glow (gift amplitude from real
  gift value). Library count = 13; DZ-13 removed from the roadmap.
  Not live-tested yet.

## DZ-12 Comment Highlight — 2026-12-09
### Added
- DZ-12 Comment Highlight (`dz12-comment-highlight`): original glossy
  dark glass chat speech bubble with hot-pink/magenta/violet neon rim,
  speech tail, empty circular avatar slot merged into the bubble, empty
  glass comment area and a faceted pink heart gem overlapping the
  top-right rim (no text/people baked in), blueprint-driven single 3.2s
  speech-bubble beat (bubble float -> neon energy travels the measured
  bubble outline incl. avatar ring and tail -> heart pulse on the same
  beat -> gem cascade). Highlights the latest REAL chat comment only
  (`sim.comment` set in OBS/studio only on chat events, author's real
  avatar/displayName/@username/message; gifts/follows/likes shimmer but
  never replace it), typing word-by-word reveal with caret, label/
  waiting text travel as `label=`/`waiting=` in the OBS URL, live mode
  before the first comment shows the waiting state, preview/simulator
  comments are labelled SIMULATED. Library count = 12; DZ-12 removed
  from the roadmap. Not live-tested yet.

## DZ-11 Live Timer — 2026-12-09
### Added
- DZ-11 Live Timer (`dz11-live-timer`): original ice-crystal clock
  ring + snowflake sapphire gems + empty glass face/banner artwork
  with a small red LIVE pill merged into the circular clock frame
  (no text/numbers/hands baked in), blueprint-driven single 3.6s
  frost-clock beat (gem cascade -> LIVE pill pulse -> ring/banner
  energy) while dynamic SVG hour/minute/second hands and the second
  ring rotate from the real elapsed seconds. Elapsed = configured
  start offset (`settings.value` seconds, travels as `value=` in the
  OBS URL, with `badge=`/`label=` for the LIVE text and timer label)
  + real seconds since mount; live mode invents nothing, non-live
  preview with no offset shows a labelled SIMULATED 01:23:45 baseline
  advancing in real time. Library count = 11; DZ-11 removed from the
  roadmap. Not live-tested yet.

## DZ-10 Streamer Social Accounts Card — 2026-12-09
### Added
- DZ-10 Social Accounts Card (`dz10-social-accounts-card`): original
  purple neon violet glass card + golden crown + empty avatar ring +
  empty name/handle plates + empty follow-button pill artwork (no
  text/logos baked in; generic dynamic platform glyphs ♪ ▶ ◎),
  blueprint-driven single 4s social rhythm (crown float -> edge
  energy -> gem cascade -> account flip + follow-button pulse).
  Accounts rotate only from streamer-configured
  `settings.socialAccounts` (Studio → Content, one per line
  `Platform:@handle` or `Platform|Display Name|@handle`, travels as
  `socials=`/`name=`/`follow=`/`handle=` in the OBS URL), falling
  back to configured title/username; live unconfigured = waiting
  state, preview unconfigured = labelled SIMULATED list. Avatar ring
  shows the streamer initial only. Library count = 10; DZ-10 removed
  from the roadmap. Not live-tested yet.

## DZ-09 Total Followers Counter — 2026-12-09
### Added
- DZ-09 Total Followers Counter (`dz09-total-followers`): original
  blue diamond star medallion + layered diamond wings + empty glass
  counter plate artwork, blueprint-driven single 3.6s wing-breath
  (wings about joints -> star glow -> gem cascade). Total = real
  `followerCount` when supplied (session count resets to avoid
  double-counting), else configured starting followers
  (`settings.value`, travels as `value=` in the OBS URL) + real new
  follows this session, with a "+N new" session chip; studio
  simulator follows increment it (labelled SIMULATED). Library
  count = 9; DZ-09 removed from the roadmap. Not live-tested yet.

## DZ-08 Heart Me Goal — 2026-12-09
### Added
- DZ-08 Heart Me Goal (`dz08-heart-me-goal`): original pink crystal
  heart artwork (alpha-erased vessel + roses + empty banner + 3
  contributor rings/plates), blueprint-driven single 1.6s heartbeat
  (heart pulse -> fill wave -> gem cascade). Fill = configured
  starting hearts (`settings.value`) + real session like amount +
  1 per subscription/member vs configurable target
  (`settings.target`), percent merged inside the heart; top-3
  contributors from the real leaderboard `likeCount`; studio
  simulator likes feed the fill (labelled SIMULATED). Library
  count = 8; DZ-08 removed from the roadmap. Not live-tested yet.

## DZ-07 Gift Goal — 2026-12-09
### Added
- DZ-07 Gift Goal (`dz07-gift-goal`): original purple-neon artwork
  (gift box + empty glass banner + empty progress track + circular
  medallion with the percent merged inside), blueprint-driven single
  3.6s rhythm (box bounce -> track energy -> medallion pulse).
  Progress = configured starting coins (`settings.value`) + real
  session gift coins vs configurable target (`settings.target`),
  percent computed; `value=`/`target=` travel in the OBS URL; studio
  simulator gifts feed the progress (labelled SIMULATED). Library
  count = 7; DZ-07 removed from the roadmap. Not live-tested yet.

## Widget library purge & DZ-series foundation — 2026-12-09
### Removed
- All old widget-library designs: 109 generic templates + 150 generated
  matrix templates deleted from `src/widget-library/registry.ts`; generic
  category renderer and sample data deleted from `WidgetRenderer.tsx`.
- Classic Overlays page old previews removed; page now shows the rebuild
  state. Legacy OBS routes (`/#/widgets/:type`) keep working pending
  rebuild so existing streams do not break (documented, not presented
  as new designs).
### Kept / Added
- Only finished artwork flagship widgets remain in the registry
  (currently DZ-01 Ice Dragon Follow Alert), with studio/OBS/text
  controls intact. `DZ_ROADMAP` (DZ-02…DZ-16) is a roadmap, not templates.
- `docs/widgets/REBUILD-PLAN.md`: inventory + numbered rebuild sequence.
- Quality supersedes the previous template-quantity goal.

## Professional engine pass — 2026-12-09
### Added
- `src/engine/`: normalized `StreamEvent`/`NormalizedUser`, `normalizeEvent`
  (legacy + bridge payloads), `AvatarResolver` (https-only validation,
  TTL/LRU cache, initials fallback, never streamer substitution), React
  `Avatar`, `EventManager` (dedupe, TikTok gift-streak hold, like
  coalescing, priority queue, buffering), leaderboard aggregation
  (daily/weekly/monthly/all-time, gift value/count/activity), provider
  capability matrix, labelled event simulator (incl. missing/invalid avatar).
- Template library (superseded by the purge above): generic + generated
  templates were added in this pass, then deleted at the user's request in
  favour of one-by-one artwork designs. Design-collection tokens remain.
- Studio: normalized simulator with avatar + SIMULATED badge, burst/no-avatar
  tests, font family, avatar shape/visibility, drag positioning + offset
  sliders, display duration, design export/import JSON, duplicate/save custom
  (localStorage).
- Events page: simulator panel (labelled), sample history labelled as demo.
- `server/`: Node+TS Socket.IO/REST backend — API-key auth (timing-safe),
  CORS allowlist (no prod wildcard), rate limiting, event ingest + normalized
  broadcast, leaderboard endpoints, health check, PostgreSQL migration SQL,
  Redis notes. In-memory store by default (documented).
- Tests: `npm test` (node:test, no new deps) — normalization, avatar,
  dedupe/streak/priority/coalesce, leaderboard buckets, simulator labelling,
  template registry assertions (updated by the purge). Server tests in `server/`.
- Docs: `docs/AUDIT.md`, `docs/INTEGRATIONS.md`, `docs/DEPLOYMENT.md`.

### Changed
- `local-bridge` now emits full normalized events (real userId/displayName/
  profilePictureUrl, giftId/count/coins/repeatEnd) plus legacy fields;
  `ALLOWED_ORIGINS` support.
- `useLiveBridge`: normalization + EventManager pipeline, unbounded
  backed-off reconnection for OBS, `stream_event` support.
- OBS views render the real event user's avatar/name; no streamer/sample
  substitution; library leaderboards aggregate real session gift events;
  alert widgets honour display duration.

### Honest remaining gaps
- TikTok route is an unofficial third-party connector; not live-verified in
  this session (needs a real live room).
- Twitch/YouTube/Kick: capability matrix + credential requirements only;
  not wired (need OAuth apps/credentials + live testing).
- PostgreSQL/Redis: schema + store interface + notes; not wired.
  Supporter history is session-local in OBS / in-memory on backend until then.
- Custom designs saved in localStorage; multi-device sync needs backend auth.
