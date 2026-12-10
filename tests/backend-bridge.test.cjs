'use strict';
/**
 * Backend bridge tests. ALL data here is SYNTHETIC: a fake connector
 * stands in for tiktok-live-connector; no real TikTok room is contacted.
 * Run: node --test tests/backend-bridge.test.cjs
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { buildEvent, validateUsername, classifyError } = require('../local-bridge/lib/normalize');
const { Supporters } = require('../local-bridge/lib/supporters');
const { createBridgeServer } = require('../local-bridge/index.js');
const { io: ioClient } = require('socket.io-client');

const silent = { log() {}, error() {} };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (fn()) return true;
    await wait(10);
  }
  return fn();
}

/** SYNTHETIC fake TikTok connector: scripted connect outcomes per username. */
class SyntheticFakeConnector extends EventEmitter {
  constructor(username, script) {
    super();
    this.username = username;
    this.script = script; // array of 'ok' | Error, consumed per connect()
    this.disconnectCalls = 0;
  }
  async connect() {
    const step = this.script.length ? this.script.shift() : 'ok';
    if (step instanceof Error) throw step;
    return { roomId: 'synthetic-room' };
  }
  async disconnect() { this.disconnectCalls++; }
}
const offlineError = () => Object.assign(new Error('User is offline'), { name: 'UserOfflineError' });
const rateError = () => Object.assign(new Error('Too many requests'), { name: 'SignatureRateLimitError' });
const authError = () => Object.assign(new Error('Unauthorized'), { name: 'AuthenticatedWebSocketConnectionError' });

function makeApp(scripts, env = {}) {
  const created = [];
  const queues = new Map(Object.entries(scripts).map(([k, v]) => [k, [...v]]));
  const app = createBridgeServer({
    env: {
      HEARTBEAT_MS: '50', RECONNECT_BASE_MS: '20', RECONNECT_MAX_MS: '80',
      OFFLINE_RETRY_MS: '30', RECONNECT_MAX_ATTEMPTS: '3', ...env,
    },
    logger: silent,
    connectorFactory: (username) => {
      const conn = new SyntheticFakeConnector(username, queues.get(username) || []);
      created.push(conn);
      return conn;
    },
  });
  return { app, created };
}

test('SYNTHETIC normalize: anonymous like unattributed, gift streak fields, member->join', () => {
  const like = buildEvent('like', { likeCount: 5, totalLikeCount: 100 });
  assert.equal(like.type, 'like'); assert.equal(like.simulated, false);
  assert.equal(like.username, undefined); assert.equal(like.user, undefined);
  assert.equal(like.likeCount, 5); assert.equal(like.totalLikeCount, 100);

  const gift = buildEvent('gift', {
    common: { msgId: 'm-1' },
    user: { userId: '42', uniqueId: 'sara', nickname: 'Sara', avatarThumb: { urlList: ['https://cdn.example/a.jpg'] } },
    giftName: 'Rose', repeatCount: 3, diamondCount: 1, repeatEnd: false,
    giftPictureUrl: 'https://cdn.example/rose.png',
  });
  assert.equal(gift.id, 'tiktok-m-1');
  assert.equal(gift.username, 'sara'); assert.equal(gift.displayName, 'Sara');
  assert.equal(gift.avatarUrl, 'https://cdn.example/a.jpg');
  assert.equal(gift.gift.coins, 1); assert.equal(gift.giftCount, 3);
  assert.equal(gift.giftCoins, 3); assert.equal(gift.amount, 3);
  assert.equal(gift.gift.repeatEnd, false);

  const join = buildEvent('member', { user: { uniqueId: 'omar' }, memberCount: 77 });
  assert.equal(join.type, 'join'); assert.equal(join.rawType, 'member');
  assert.equal(join.viewerCount, 77); assert.equal(join.userId, undefined);

  const envelope = buildEvent('envelope', {
    user: { uniqueId: 'sara' }, envelopeInfo: { diamondCount: 5000 },
  });
  assert.equal(envelope.rawType, 'envelope');
  assert.equal(envelope.amount, undefined); // pool value not attributed

  assert.equal(validateUsername(' @Sara_1 '), 'Sara_1');
  assert.equal(validateUsername('@sa ra'), 'sara');
  assert.equal(validateUsername('!!'), '');
  assert.equal(validateUsername(''), '');
  assert.equal(classifyError(offlineError()).code, 'OFFLINE');
  assert.equal(classifyError(rateError()).code, 'RATE_LIMITED');
  assert.equal(classifyError(authError()).code, 'AUTH');
  assert.equal(classifyError(new Error('socket hang up')).code, 'CONNECTION_ERROR');
});

test('SYNTHETIC supporters: dedupe, streak counted once, periods, simulated/anonymous excluded', () => {
  const s = new Supporters();
  const now = Date.UTC(2026, 0, 15, 12);
  const gift = (id, count, repeatEnd, ts = now, extra = {}) => ({
    id, platform: 'tiktok', type: 'gift', timestamp: ts, simulated: false,
    userId: 'u1', username: 'sara', giftCount: count, giftCoins: count * 10,
    amount: count * 10, gift: { count, coins: 10, repeatEnd }, ...extra,
  });
  assert.equal(s.addEvent(gift('a', 1, false)).counted, false);
  assert.equal(s.addEvent(gift('b', 2, false)).reason, 'streak-pending');
  assert.equal(s.addEvent(gift('c', 3, true)).counted, true);
  assert.equal(s.addEvent(gift('c', 3, true)).reason, 'duplicate');
  assert.equal(s.addEvent(gift('sim', 99, true, now, { simulated: true })).reason, 'simulated');
  assert.equal(s.addEvent({ id: 'anon', type: 'like', likeCount: 50, simulated: false, timestamp: now }).reason, 'anonymous');
  s.addEvent(gift('old', 5, true, Date.UTC(2025, 11, 1))); // last month
  assert.equal(s.leaderboard('session', 'coins', 10, now)[0].coins, 80); // 30 + 50 session
  assert.equal(s.leaderboard('daily', 'coins', 10, now)[0].coins, 30);
  assert.equal(s.leaderboard('weekly', 'coins', 10, now)[0].coins, 30);
  assert.equal(s.leaderboard('monthly', 'coins', 10, now)[0].coins, 30);
  assert.equal(s.leaderboard('all', 'coins', 10, now)[0].coins, 80);
  s.resetSession();
  assert.equal(s.leaderboard('session', 'coins', 10, now).length, 0);
  assert.equal(s.leaderboard('all', 'coins', 10, now)[0].coins, 80);
});

test('SYNTHETIC bridge HTTP+Socket.IO: endpoints, connect/disconnect, dedupe, no duplicate connection', async () => {
  const { app, created } = makeApp({ synthetic_user: ['ok'] });
  const addr = await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${addr.port}`;
  const socket = ioClient(base, { transports: ['websocket'] });
  try {
    const statuses = [];
    const events = [];
    socket.on('connection_status', (s) => statuses.push(s));
    socket.on('stream_event', (e) => events.push(e));
    await until(() => socket.connected);

    let r = await fetch(`${base}/health`);
    let body = await r.json();
    assert.equal(r.status, 200); assert.equal(body.ok, true); assert.equal(body.isLive, false);

    r = await fetch(`${base}/api/connection`);
    body = await r.json();
    assert.equal(body.state, 'BRIDGE_CONNECTED'); // socket present, no TikTok yet
    assert.equal(body.isLive, false);

    r = await fetch(`${base}/api/connect`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: '!!bad' }),
    });
    assert.equal(r.status, 400);

    r = await fetch(`${base}/api/connect`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: '@synthetic_user' }),
    });
    assert.equal(r.status, 202);
    assert.equal(await until(() => app.bridge.getStatus().state === 'TIKTOK_CONNECTED'), true);
    let status = app.bridge.getStatus();
    assert.equal(status.isLive, true);
    assert.equal(status.username, 'synthetic_user');
    assert.ok(status.connectedAt > 0);

    // Duplicate connect for same account: no second connector.
    await fetch(`${base}/api/connect`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'synthetic_user' }),
    });
    assert.equal(created.length, 1);

    // Synthetic events incl. duplicate msgId and a gift streak.
    const conn = created[0];
    conn.emit('follow', { common: { msgId: 'f1' }, user: { userId: '9', uniqueId: 'fan1' } });
    conn.emit('follow', { common: { msgId: 'f1' }, user: { userId: '9', uniqueId: 'fan1' } });
    conn.emit('gift', { common: { msgId: 'g1' }, user: { userId: '9', uniqueId: 'fan1' }, giftName: 'Rose', repeatCount: 1, diamondCount: 1, repeatEnd: false });
    conn.emit('gift', { common: { msgId: 'g2' }, user: { userId: '9', uniqueId: 'fan1' }, giftName: 'Rose', repeatCount: 4, diamondCount: 1, repeatEnd: true });
    conn.emit('like', { likeCount: 3, totalLikeCount: 500 });
    conn.emit('roomUser', { viewerCount: 123 });
    assert.equal(await until(() => events.length >= 4), true);
    status = app.bridge.getStatus();
    assert.equal(status.eventsReceived, 5);
    assert.equal(status.eventsProcessed, 4);
    assert.equal(status.totalLikes, 500);
    assert.equal(status.viewers, 123);
    assert.equal(status.lastEventType, 'like');
    assert.ok(events.every((e) => e.simulated === false && e.platform === 'tiktok'));

    r = await fetch(`${base}/api/supporters?period=session`);
    body = await r.json();
    assert.equal(body.entries[0].username, 'fan1');
    assert.equal(body.entries[0].coins, 4); // streak final only, not 1+4

    r = await fetch(`${base}/api/diagnostics`);
    body = await r.json();
    assert.equal(body.connector.package, 'tiktok-live-connector');
    assert.equal(body.connector.official, false);
    assert.equal(body.duplicatesDropped, 1);

    r = await fetch(`${base}/status`);
    assert.equal((await r.json()).state, 'TIKTOK_CONNECTED');

    // CORS: allowed origin reflected, evil origin not.
    r = await fetch(`${base}/health`, { headers: { origin: 'https://dzoverly.online' } });
    assert.equal(r.headers.get('access-control-allow-origin'), 'https://dzoverly.online');
    r = await fetch(`${base}/health`, { headers: { origin: 'https://evil.example' } });
    assert.equal(r.headers.get('access-control-allow-origin'), null);

    // Socket disconnect_tiktok.
    const ack = await socket.emitWithAck('disconnect_tiktok', {});
    assert.equal(ack.ok, true);
    status = app.bridge.getStatus();
    assert.equal(status.isLive, false);
    assert.equal(status.username, null);
    assert.ok(['DISCONNECTED', 'BRIDGE_CONNECTED'].includes(status.state));

    // Reconnect endpoint uses last username.
    r = await fetch(`${base}/api/reconnect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(r.status, 202);
    assert.equal(await until(() => app.bridge.getStatus().state === 'TIKTOK_CONNECTED'), true);

    r = await fetch(`${base}/api/disconnect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(r.status, 200);
    assert.equal(app.bridge.getStatus().isLive, false);
    assert.ok(statuses.length >= 3); // heartbeat + transitions
  } finally {
    socket.close();
    await app.close();
  }
});

test('SYNTHETIC bridge: offline polls then connects; rate-limited and auth states; account change cleanup', async () => {
  const { app, created } = makeApp({
    goes_live_later: [offlineError(), offlineError(), 'ok'],
    limited_user: [rateError(), rateError(), rateError(), rateError()],
    auth_user: [authError()],
  });
  const addr = await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${addr.port}`;
  try {
    await app.bridge.connect('goes_live_later');
    assert.equal(await until(() => app.bridge.getStatus().state === 'TIKTOK_OFFLINE', 1000), true);
    assert.equal(app.bridge.getStatus().isLive, false);
    assert.equal(await until(() => app.bridge.getStatus().state === 'TIKTOK_CONNECTED', 3000), true);

    // Account change drops the old connection.
    const firstConn = created[created.length - 1];
    await app.bridge.connect('auth_user');
    assert.equal(await until(() => app.bridge.getStatus().state === 'AUTH_ERROR'), true);
    assert.ok(firstConn.disconnectCalls >= 1);
    assert.equal(app.bridge.getStatus().lastError.code, 'AUTH');
    const authAttempts = created.filter((c) => c.username === 'auth_user').length;
    await wait(200);
    assert.equal(created.filter((c) => c.username === 'auth_user').length, authAttempts); // no blind retry

    await app.bridge.connect('limited_user');
    assert.equal(await until(() => app.bridge.getStatus().state === 'RATE_LIMITED'), true);
    assert.equal(app.bridge.getStatus().lastError.code, 'RATE_LIMITED');
    assert.equal(app.bridge.getStatus().isLive, false);

    const r = await fetch(`${base}/api/disconnect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(r.status, 200);
    const attemptsAtDisconnect = created.length;
    await wait(250);
    assert.equal(created.length, attemptsAtDisconnect); // retries cancelled
  } finally {
    await app.close();
  }
});

test('SYNTHETIC bridge: streamEnd goes offline; drop reconnects with backoff', async () => {
  const { app, created } = makeApp({ drop_user: ['ok', 'ok', 'ok'] });
  await app.listen(0, '127.0.0.1');
  try {
    await app.bridge.connect('drop_user');
    assert.equal(await until(() => app.bridge.getStatus().state === 'TIKTOK_CONNECTED'), true);
    created[0].emit('disconnected');
    assert.equal(await until(() => app.bridge.getStatus().state === 'TIKTOK_CONNECTED', 3000), true);
    assert.ok(created.length >= 2);
    created[created.length - 1].emit('streamEnd');
    assert.equal(await until(() => app.bridge.getStatus().state === 'TIKTOK_OFFLINE'), true);
    assert.equal(app.bridge.getStatus().isLive, false);
    await app.bridge.disconnect();
  } finally {
    await app.close();
  }
});

test('SYNTHETIC bridge BASE_PATH=/widget: prefixed and bare HTTP + Socket.IO paths, events across both', async () => {
  const { normalizeBasePath, resolveBasePaths, stripBasePath } = require('../local-bridge/index.js');
  assert.equal(normalizeBasePath('/widget/'), '/widget');
  assert.equal(normalizeBasePath('widget'), '/widget');
  assert.equal(normalizeBasePath('/'), '');
  assert.equal(normalizeBasePath('/bad path!'), '');
  assert.deepEqual(resolveBasePaths({}), ['/widget']);
  assert.deepEqual(resolveBasePaths({ BASE_PATH: '/widget' }), ['/widget']);
  assert.equal(stripBasePath('/widget/health', ['/widget']), '/health');
  assert.equal(stripBasePath('/widget', ['/widget']), '/');
  assert.equal(stripBasePath('/health', ['/widget']), '/health');
  assert.equal(stripBasePath('/widgetry/health', ['/widget']), '/widgetry/health');

  const { app, created } = makeApp({ widget_user: ['ok'] }, { BASE_PATH: '/widget' });
  const addr = await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${addr.port}`;
  // Client A via the prefixed socket path (as https://dzoverly.online/widget
  // resolves to), client B via the bare default path.
  const sockA = ioClient(base, { path: '/widget/socket.io/', transports: ['websocket'] });
  const sockB = ioClient(base, { transports: ['websocket'] });
  try {
    for (const p of ['/widget/health', '/health', '/widget', '/widget/status', '/status',
      '/widget/api/connection', '/api/connection', '/widget/api/diagnostics']) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 200, p);
      const body = await r.json();
      assert.equal(body.ok !== false, true, p);
      if (p.endsWith('/health') || p === '/widget') {
        assert.equal(body.ok, true, p);
        assert.deepEqual(body.basePaths, ['/widget'], p);
      }
    }
    const eventsA = [];
    const eventsB = [];
    sockA.on('stream_event', (e) => eventsA.push(e));
    sockB.on('stream_event', (e) => eventsB.push(e));
    assert.equal(await until(() => sockA.connected && sockB.connected), true);
    const ackA = await sockA.emitWithAck('connect_tiktok', { username: 'widget_user' });
    assert.equal(ackA.ok, true);
    const ackB = await sockB.emitWithAck('join_room', { username: 'widget_user' });
    assert.equal(ackB.ok, true);
    assert.equal(await until(() => app.bridge.getStatus().state === 'TIKTOK_CONNECTED'), true);
    assert.equal(created.length, 1); // one shared TikTok connection
    // SYNTHETIC fake-connector event must reach clients on BOTH paths.
    created[0].emit('follow', { common: { msgId: 'w1' }, user: { userId: '7', uniqueId: 'fan_widget' } });
    assert.equal(await until(() => eventsA.length >= 1 && eventsB.length >= 1), true);
    assert.equal(eventsA[0].username, 'fan_widget');
    assert.equal(eventsB[0].id, eventsA[0].id);
    // Prefixed REST disconnect works too.
    const r = await fetch(`${base}/widget/api/disconnect`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: 'widget_user' }),
    });
    assert.equal(r.status, 200);
    assert.equal(app.bridge.getStatus().isLive, false);
  } finally {
    sockA.close();
    sockB.close();
    await app.close();
  }

  // Default mode (no BASE_PATH): bare routes work, /widget prefix too.
  const plain = makeApp({});
  const addr2 = await plain.app.listen(0, '127.0.0.1');
  try {
    for (const p of ['/health', '/widget/health']) {
      const r = await fetch(`http://127.0.0.1:${addr2.port}${p}`);
      assert.equal(r.status, 200, p);
      assert.equal((await r.json()).ok, true, p);
    }
  } finally {
    await plain.app.close();
  }
});

test('SYNTHETIC sign-server EEXIST: Arabic CONNECTION_ERROR, deduped log, bounded slow retry', async () => {
  // Classification: bare payload text, wrapped {exception,info}, and a
  // Node-style fs error all map to SIGN_SERVER_ERROR with raw detail kept.
  for (const err of [
    new Error('open EEXIST'),
    { info: 'Error while connecting', exception: new Error('open EEXIST') },
    Object.assign(new Error("EEXIST: file already exists, open '/home/x/.tmp/lock'"),
      { code: 'EEXIST', syscall: 'open', path: '/home/x/.tmp/lock' }),
    Object.assign(new Error('[Sign Error] Unexpected sign server status 500. Payload:\nopen EEXIST'),
      { name: 'SignAPIError', requestId: 'req-1', agentId: 'agent-1' }),
  ]) {
    const c = classifyError(err);
    assert.equal(c.code, 'SIGN_SERVER_ERROR');
    assert.match(c.message, /خادم توقيع TikTok/);
    assert.match(c.detail, /EEXIST/);
    assert.equal(c.detail.includes('/home/x'), false); // path reduced
  }

  // Fake connector that BOTH emits 'error' and rejects connect() with the
  // same failure (what tiktok-live-connector does) must log it once,
  // surface CONNECTION_ERROR immediately (not eternal CONNECTING), and
  // stop after SIGN_MAX_ATTEMPTS retries.
  const { Bridge } = require('../local-bridge/lib/bridge');
  let attempts = 0;
  const bridge = new Bridge({
    logger: silent,
    heartbeatMs: 0,
    reconnectBaseMs: 10, reconnectMaxMs: 20,
    signRetryMs: 15, signMaxAttempts: 2,
    connectorFactory: () => {
      const conn = new SyntheticFakeConnector('live_user', []);
      conn.connect = async () => {
        attempts++;
        const err = new Error('open EEXIST');
        conn.emit('error', { info: 'Error while connecting', exception: err });
        throw err;
      };
      return conn;
    },
  });
  try {
    await bridge.connect('live_user');
    assert.equal(await until(() => bridge.getStatus().state === 'CONNECTION_ERROR'), true);
    assert.equal(bridge.getStatus().lastError.code, 'SIGN_SERVER_ERROR');
    assert.match(bridge.getStatus().lastError.message, /Euler/);
    assert.equal(bridge.errorLog.length, 1); // deduped error-event + rejection
    // Bounded: initial attempt + 2 slow retries, then it stops.
    assert.equal(await until(() => attempts >= 3 && !bridge.nextReconnectAt, 3000), true);
    await wait(80);
    assert.equal(attempts, 3);
    assert.equal(bridge.getStatus().state, 'CONNECTION_ERROR');
    assert.equal(bridge.getStatus().isLive, false);
  } finally {
    await bridge.close();
  }
});

test('ensureTmpDir: EEXIST-safe, writable app-local dir', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { ensureTmpDir } = require('../local-bridge/lib/ensureTmpDir');
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'dz-bridge-test-'));
  try {
    const env = {};
    const dir = ensureTmpDir(base, env);
    assert.equal(dir, path.join(base, '.tmp'));
    assert.equal(env.TMPDIR, dir);
    // Second call (dir already exists) is fine, not an EEXIST crash.
    assert.equal(ensureTmpDir(base, {}), dir);
    // A stale regular file where the dir should be: null, no throw.
    const base2 = fs.mkdtempSync(path.join(os.tmpdir(), 'dz-bridge-test2-'));
    fs.writeFileSync(path.join(base2, '.tmp'), 'stale');
    assert.equal(ensureTmpDir(base2, {}), null);
    fs.rmSync(base2, { recursive: true, force: true });
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});
