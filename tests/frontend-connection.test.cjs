const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildObsUrl, buildObsWidgetUrl, buildObsSceneUrl, buildObsLibraryUrl,
  buildObsKindUrl, parseObsUrl, validateObsUrl, checkObsRoute,
  setExplicitBridgeUrlForLinks, LIBRARY_WIDGET_IDS, CLASSIC_WIDGET_TYPES,
  OBS_LINK_KINDS,
} = require('../.test-build/utils/obsUrl.js');
const {
  cleanUsername, validateUsername, normalizeBridgeUrl, bridgeSocketTarget, resolveBridge,
  mixedContentWarning, initialSnapshot, reduceConnection, isTikTokConnected,
  separateEvents, aggregateRealStats, CONNECTION_STATES,
} = require('../.test-build/connection/connectionCore.js');
const { normalizeEvent } = require('../.test-build/engine/types.js');
const { aggregateLeaderboard } = require('../.test-build/engine/leaderboard.js');
const { WIDGET_REGISTRY, getResolvedWidgetSettings } = require('../.test-build/widget-library/registry.js');

const BASE = 'https://dzoverly.online/';
const UID = 'dz-test-uid';

test('URL builder: every DZ-01..17 library link carries uid+user+settings, no implicit bridge', () => {
  setExplicitBridgeUrlForLinks(null);
  assert.equal(LIBRARY_WIDGET_IDS.length, 17);
  for (const w of WIDGET_REGISTRY) {
    const url = buildObsLibraryUrl(w.id, UID, '@streamer_1', getResolvedWidgetSettings(w), { baseUrl: BASE });
    const parsed = parseObsUrl(url);
    assert.equal(parsed.kind, 'library', w.id);
    assert.equal(parsed.widgetId, w.id);
    assert.equal(parsed.uid, UID);
    assert.equal(parsed.username, 'streamer_1');
    assert.equal(parsed.bridgeUrl, null, `${w.id} must not silently carry localhost bridge`);
    assert.ok(parsed.params.fs !== undefined, `${w.id} settings travel in link`);
    const v = validateObsUrl(url, { requireUsername: true });
    assert.equal(v.ok, true, `${w.id}: ${v.errors.join('; ')}`);
  }
});

test('URL builder: classic, scene and friendly-kind links validate', () => {
  setExplicitBridgeUrlForLinks(null);
  for (const type of CLASSIC_WIDGET_TYPES) {
    const url = buildObsWidgetUrl(type, UID, 'streamer_1', undefined, { baseUrl: BASE });
    assert.equal(validateObsUrl(url).ok, true, type);
    assert.equal(checkObsRoute(url).ok, true, type);
  }
  const scene = buildObsSceneUrl('main-scene', UID, 'streamer_1', {
    baseUrl: BASE,
    params: { items: JSON.stringify([{ t: 'gift', x: 1, y: 2, w: 30, h: 20 }]) },
  });
  assert.equal(parseObsUrl(scene).kind, 'scene');
  assert.equal(validateObsUrl(scene).ok, true);
  for (const kind of Object.keys(OBS_LINK_KINDS)) {
    const url = buildObsKindUrl(kind, UID, 'streamer_1', undefined, { baseUrl: BASE });
    assert.equal(validateObsUrl(url).ok, true, kind);
  }
  // ranking/likes/gifts/followers/supporters/comments/goals aliases exist
  for (const kind of ['ranking', 'likes', 'gifts', 'followers', 'supporters', 'comments', 'goals', 'overlay', 'scene']) {
    assert.ok(OBS_LINK_KINDS[kind], kind);
  }
});

test('URL builder: explicit bridge is carried, invalid links are rejected', () => {
  setExplicitBridgeUrlForLinks('http://localhost:4000/');
  const withBridge = buildObsWidgetUrl('like', UID, 'streamer_1', undefined, { baseUrl: BASE });
  assert.equal(parseObsUrl(withBridge).bridgeUrl, 'http://localhost:4000');
  setExplicitBridgeUrlForLinks(null);
  const overridden = buildObsUrl({
    path: '/widgets/like', uid: UID, username: 'streamer_1',
    bridgeUrl: 'https://bridge.example.com', baseUrl: BASE,
  });
  assert.equal(parseObsUrl(overridden).bridgeUrl, 'https://bridge.example.com');

  assert.equal(validateObsUrl(`${BASE}#/widgets/lib/dz99-nope?uid=${UID}&user=x`).ok, false);
  assert.equal(validateObsUrl(`${BASE}#/widgets/nope?uid=${UID}&user=x`).ok, false);
  assert.equal(validateObsUrl(`${BASE}#/widgets/like?user=x`).ok, false); // missing uid
  assert.equal(validateObsUrl(`${BASE}#/widgets/like?uid=${UID}`, { requireUsername: true }).ok, false);
  assert.equal(validateObsUrl('https://example.com/no-hash').ok, false);
  assert.equal(checkObsRoute(`${BASE}#/nowhere?uid=${UID}`).ok, false);
  // params survive a parse round-trip (reload-safe hash links)
  const url = buildObsWidgetUrl('screen', UID, '@a.b_c', { screen: 3 }, { baseUrl: BASE });
  const parsed = parseObsUrl(url);
  assert.equal(parsed.params.screen, '3');
  assert.equal(parsed.username, 'a.b_c');
});

test('username cleaning and bridge resolution rules', () => {
  assert.equal(cleanUsername('  @@Streamer_1 '), 'Streamer_1');
  assert.equal(cleanUsername('https://www.tiktok.com/@streamer_1'), 'streamer_1');
  assert.equal(validateUsername('').ok, false);
  assert.equal(validateUsername('bad name!').ok, false);
  assert.equal(validateUsername('@good.name_1').ok, true);
  assert.equal(normalizeBridgeUrl('http://localhost:4000///'), 'http://localhost:4000');
  assert.equal(normalizeBridgeUrl('ftp://x'), null);
  assert.equal(normalizeBridgeUrl('http://user:pass@localhost:4000'), null);

  // Public origin: no auto-connect to localhost without explicit config.
  const pub = resolveBridge({ origin: 'https://dzoverly.online' });
  assert.equal(pub.autoAllowed, false);
  assert.equal(pub.source, 'public-default-blocked');
  // Explicit settings bridge: allowed and carried.
  const explicit = resolveBridge({ explicitUrl: 'http://localhost:4000', origin: 'https://dzoverly.online' });
  assert.equal(explicit.autoAllowed, true);
  assert.equal(explicit.explicit, true);
  // User pressed Connect: allowed.
  assert.equal(resolveBridge({ origin: 'https://dzoverly.online', userInitiated: true }).autoAllowed, true);
  // Local dev origin: default allowed.
  assert.equal(resolveBridge({ origin: 'http://localhost:5173' }).autoAllowed, true);

  assert.ok(mixedContentWarning('https:', 'http://192.168.1.5:4000'));
  assert.equal(mixedContentWarning('https:', 'https://bridge.example.com'), null);
  assert.equal(mixedContentWarning('http:', 'http://localhost:4000'), null);
});

test('connection state machine: Connected only on TIKTOK_CONNECTED', () => {
  assert.equal(CONNECTION_STATES.length, 10);
  let s = initialSnapshot('http://localhost:4000', 1000);
  assert.equal(isTikTokConnected(s), false);
  s = reduceConnection(s, { type: 'connect_requested', username: '@streamer_1', bridgeUrl: 'http://localhost:4000', bridgeExplicit: true, now: 1100 });
  assert.equal(s.state, 'CONNECTING');
  assert.equal(s.username, 'streamer_1');
  s = reduceConnection(s, { type: 'bridge_health_ok', now: 1200 });
  assert.equal(s.bridgeOnline, true);
  assert.equal(isTikTokConnected(s), false);
  s = reduceConnection(s, { type: 'socket_connected', now: 1300 });
  assert.equal(s.state, 'BRIDGE_CONNECTED');
  assert.equal(isTikTokConnected(s), false, 'socket alone is not Connected');
  s = reduceConnection(s, {
    type: 'connection_status', now: 1400,
    payload: { state: 'TIKTOK_CONNECTED', username: 'streamer_1', isLive: true, connectedAt: 1400, eventsReceived: 0, eventsProcessed: 0, errors: [], reconnectAttempts: 0, viewers: 12, totalLikes: 34 },
  });
  assert.equal(isTikTokConnected(s), true);
  assert.equal(s.viewers, 12);
  assert.equal(s.totalLikes, 34);
  // Real event moves counters; simulated does not.
  s = reduceConnection(s, { type: 'event_received', eventType: 'gift', simulated: false, processed: true, now: 1500 });
  assert.equal(s.eventsProcessed, 1);
  assert.equal(s.lastEventType, 'gift');
  s = reduceConnection(s, { type: 'event_received', eventType: 'like', simulated: true, processed: true, now: 1600 });
  assert.equal(s.eventsProcessed, 1, 'simulated must not count as real');
  assert.equal(s.simulatedEvents, 1);
  assert.equal(s.lastEventType, 'gift');
  // Drop + reconnect + offline room + errors.
  s = reduceConnection(s, { type: 'socket_disconnected', willReconnect: true, now: 1700 });
  assert.equal(s.state, 'RECONNECTING');
  s = reduceConnection(s, { type: 'connection_status', payload: { state: 'TIKTOK_OFFLINE', isLive: false }, now: 1800 });
  assert.equal(s.state, 'TIKTOK_OFFLINE');
  assert.equal(s.isLive, false);
  s = reduceConnection(s, { type: 'bridge_health_failed', message: 'down', now: 1900 });
  assert.equal(s.state, 'BRIDGE_OFFLINE');
  assert.ok(s.errors.some((e) => e.message === 'down'));
  s = reduceConnection(s, { type: 'disconnect_requested', now: 2000 });
  assert.equal(s.state, 'DISCONNECTED');
  // Legacy status mapping still works through connection_status payloads.
  s = reduceConnection(s, { type: 'connection_status', payload: { state: 'offline' }, now: 2100 });
  assert.equal(s.state, 'TIKTOK_OFFLINE');
  s = reduceConnection(s, { type: 'error', message: 'slow down', state: 'RATE_LIMITED', now: 2200 });
  assert.equal(s.state, 'RATE_LIMITED');
});

test('contract stream_event normalization (giftCoins/likeCount/totalLikeCount)', () => {
  const gift = normalizeEvent({
    id: 'e1', platform: 'tiktok', type: 'gift', timestamp: 5000,
    userId: 'u1', username: '@lina', displayName: 'Lina',
    avatarUrl: 'https://cdn.example.com/a.png',
    giftName: 'Galaxy', giftCount: 2, giftCoins: 2000,
    giftImageUrl: 'https://cdn.example.com/g.png', simulated: false,
  }, 'tiktok');
  assert.equal(gift.amount, 2000);
  assert.equal(gift.gift.count, 2);
  assert.equal(gift.gift.coins, 1000);
  assert.equal(gift.user.username, 'lina');
  const like = normalizeEvent({
    id: 'e2', platform: 'tiktok', type: 'like', timestamp: 6000,
    userId: 'u2', username: 'omar', likeCount: 15, totalLikeCount: 900,
    followerCount: 1234, simulated: false,
  }, 'tiktok');
  assert.equal(like.amount, 15);
  assert.equal(like.likeCount, 15);
  assert.equal(like.totalLikeCount, 900);
  assert.equal(like.followerCount, 1234);
});

test('simulated separation: stats and leaderboard use real events only', () => {
  const real = normalizeEvent({ id: 'r1', type: 'gift', username: 'lina', userId: '1', giftName: 'Rose', giftCount: 1, giftCoins: 10, timestamp: 1000 }, 'tiktok');
  const sim = normalizeEvent({ id: 's1', type: 'gift', username: 'fake', userId: '9', giftName: 'Galaxy', giftCount: 1, giftCoins: 99999, timestamp: 1001, simulated: true }, 'tiktok');
  const simLike = normalizeEvent({ id: 's2', type: 'like', username: 'fake', userId: '9', likeCount: 5000, timestamp: 1002, simulated: true }, 'tiktok');
  const { real: realOnly, simulated } = separateEvents([real, sim, simLike]);
  assert.equal(realOnly.length, 1);
  assert.equal(simulated.length, 2);
  const stats = aggregateRealStats([real, sim, simLike], 2000);
  assert.equal(stats.events, 1);
  assert.equal(stats.giftCoins, 10);
  assert.equal(stats.likes, null, 'no real likes => Not Available, not invented');
  assert.equal(stats.supporters.length, 1);
  assert.equal(stats.supporters[0].user.username, 'lina');
  const board = aggregateLeaderboard([real, sim], 'all', 'giftValue', 2000);
  assert.equal(board.length, 1);
  assert.equal(board[0].giftValue, 10);
});

test('bridge under a path (dzoverly.online/widget): socket target split, OBS link preserves it', () => {
  assert.deepEqual(bridgeSocketTarget('https://dzoverly.online/widget'),
    { origin: 'https://dzoverly.online', path: '/widget/socket.io/' });
  assert.deepEqual(bridgeSocketTarget('https://dzoverly.online/widget/'),
    { origin: 'https://dzoverly.online', path: '/widget/socket.io/' });
  assert.deepEqual(bridgeSocketTarget('http://localhost:4000'),
    { origin: 'http://localhost:4000', path: '/socket.io/' });
  assert.equal(normalizeBridgeUrl('https://dzoverly.online/widget/'), 'https://dzoverly.online/widget');
  setExplicitBridgeUrlForLinks('https://dzoverly.online/widget');
  const url = buildObsWidgetUrl('like', UID, 'streamer_1', undefined, { baseUrl: BASE });
  assert.equal(parseObsUrl(url).bridgeUrl, 'https://dzoverly.online/widget');
  assert.equal(validateObsUrl(url).ok, true);
  setExplicitBridgeUrlForLinks(null);
});

test('connection_status lastError surfaces once (legacy repeat deduped), error state not CONNECTING', () => {
  const { reduceConnection, initialSnapshot } = require('../.test-build/connection/connectionCore.js');
  let s = initialSnapshot('https://dzoverly.online/widget', 1000);
  const msg = 'خادم توقيع TikTok (Euler) تعذّر عليه إنشاء الاتصال مؤقتًا.';
  s = reduceConnection(s, {
    type: 'connection_status', now: 2000,
    payload: {
      state: 'CONNECTION_ERROR', username: 'live_user', isLive: false,
      lastError: { code: 'SIGN_SERVER_ERROR', message: msg, at: 2000 },
      reconnectAttempts: 1,
    },
  });
  assert.equal(s.state, 'CONNECTION_ERROR');
  assert.equal(s.detail, msg);
  assert.equal(s.errors.length, 1);
  assert.equal(s.errors[0].code, 'SIGN_SERVER_ERROR');
  // Legacy bridge_status repeat of the same message must not duplicate.
  s = reduceConnection(s, {
    type: 'connection_status', now: 2100,
    payload: { state: 'CONNECTION_ERROR', username: 'live_user', message: msg, error: msg },
  });
  assert.equal(s.errors.length, 1);
  assert.equal(s.state, 'CONNECTION_ERROR');
});
