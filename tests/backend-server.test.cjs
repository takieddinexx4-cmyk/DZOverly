'use strict';
/**
 * Backend server tests. ALL event data is SYNTHETIC (simulated or clearly
 * fake ids). PostgreSQL is exercised through a fake pool (no real DB in
 * this environment). Run: node --test tests/backend-server.test.cjs
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');
const path = require('node:path');

const serverDir = path.join(__dirname, '..', 'server');
let normalizeEvent; let InMemoryStore; let PostgresStore;
let httpServer; let io; let base;

before(async () => {
  execSync('npm run build', { cwd: serverDir, stdio: 'pipe' });
  ({ normalizeEvent } = require('../server/dist/normalize.js'));
  ({ InMemoryStore } = require('../server/dist/store.js'));
  ({ PostgresStore } = require('../server/dist/postgres.js'));
  process.env.API_KEY = 'synthetic-test-key';
  delete process.env.DATABASE_URL;
  ({ httpServer, io } = require('../server/dist/index.js'));
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${httpServer.address().port}`;
});
after(async () => {
  await new Promise((resolve) => io.close(() => resolve()));
  if (httpServer.listening) await new Promise((resolve) => httpServer.close(() => resolve()));
});

test('SYNTHETIC normalize: unified flat fields, nothing invented', () => {
  const ev = normalizeEvent({
    id: 'syn-1', platform: 'tiktok', type: 'gift', simulated: false,
    username: '@sara', displayName: 'Sara', giftName: 'Rose',
    giftCount: 2, giftCoins: 2, likeCount: undefined,
    gift: { coins: 1, repeatEnd: true },
  });
  assert.equal(ev.username, 'sara');
  assert.equal(ev.giftName, 'Rose'); assert.equal(ev.giftCount, 2);
  assert.equal(ev.amount, 2); assert.equal(ev.simulated, false);
  const anon = normalizeEvent({ platform: 'tiktok', type: 'like', likeCount: 7 });
  assert.equal(anon.username, undefined); assert.equal(anon.userId, undefined);
  assert.equal(anon.likeCount, 7);
  const sim = normalizeEvent({ platform: 'simulator', type: 'follow', username: 'ghost' });
  assert.equal(sim.simulated, true);
});

test('SYNTHETIC InMemoryStore: dedupe/streak/simulated/session/periods', async () => {
  const s = new InMemoryStore(100);
  const now = Date.UTC(2026, 0, 15, 12);
  const gift = (id, count, repeatEnd, ts = now, extra = {}) => normalizeEvent({
    id, platform: 'tiktok', type: 'gift', timestamp: ts,
    user: { userId: 'u1', username: 'sara' },
    gift: { name: 'Rose', count, coins: 10, repeatEnd }, ...extra,
  });
  assert.equal(await s.addEvent(gift('s1', 1, false)), true);
  assert.equal(await s.addEvent(gift('s2', 3, true)), true);
  assert.equal(await s.addEvent(gift('s2', 3, true)), false);
  await s.addEvent(gift('sim', 50, true, now, { simulated: true }));
  await s.addEvent(gift('old', 2, true, Date.UTC(2025, 11, 20)));
  assert.equal((await s.leaderboard('session', 'coins', 10, now))[0].coins, 50);
  assert.equal((await s.leaderboard('daily', 'coins', 10, now))[0].coins, 30);
  assert.equal((await s.leaderboard('all', 'coins', 10, now))[0].coins, 50);
  assert.equal((await s.listEvents(10, { simulated: true })).length, 1);
  await s.startSession();
  assert.equal((await s.leaderboard('session', 'coins', 10, now)).length, 0);
  assert.equal((await s.leaderboard('all', 'coins', 10, now))[0].coins, 50);
});

/** SYNTHETIC fake pg pool: records queries, simulates PK conflict. */
function fakePool() {
  const queries = [];
  const insertedIds = new Set();
  const client = {
    async query(text, params = []) {
      queries.push({ text, params });
      if (/INSERT INTO users/.test(text)) return { rows: [{ id: 7 }] };
      if (/INSERT INTO stream_events/.test(text)) {
        if (insertedIds.has(params[0])) return { rows: [] };
        insertedIds.add(params[0]);
        return { rows: [{ id: params[0] }] };
      }
      return { rows: [] };
    },
    release() {},
  };
  return {
    queries,
    async query(text, params = []) {
      queries.push({ text, params });
      if (/FROM supporter_stats/.test(text)) {
        return { rows: [{ platform: 'tiktok', platform_user_id: 'u1', username: 'sara', coins: '30', gift_count: '3', event_count: '1', follows: '0', likes: '0', shares: '0', chats: '0', last_event_at: 123 }] };
      }
      if (/COUNT\(\*\)/.test(text)) return { rows: [{ c: '2' }] };
      return { rows: [] };
    },
    async connect() { return client; },
  };
}

test('SYNTHETIC PostgresStore (fake pool): transaction, dedupe, simulated not aggregated', async () => {
  const pool = fakePool();
  const store = new PostgresStore(pool);
  await store.init();
  const ev = normalizeEvent({
    id: 'pg-1', platform: 'tiktok', type: 'gift',
    user: { userId: 'u1', username: 'sara' },
    gift: { name: 'Rose', count: 3, coins: 10, repeatEnd: true },
  });
  assert.equal(await store.addEvent(ev), true);
  assert.equal(await store.addEvent(ev), false); // PK conflict -> duplicate
  const statsInserts = pool.queries.filter((q) => /INSERT INTO supporter_stats/.test(q.text));
  assert.equal(statsInserts.length, 1);
  assert.equal(statsInserts[0].params[2], 30); // coins delta

  const sim = normalizeEvent({
    id: 'pg-sim', platform: 'tiktok', type: 'gift', simulated: true,
    user: { userId: 'u1', username: 'sara' }, gift: { count: 9, coins: 10, repeatEnd: true },
  });
  assert.equal(await store.addEvent(sim), true);
  assert.equal(pool.queries.filter((q) => /INSERT INTO supporter_stats/.test(q.text)).length, 1);

  const board = await store.leaderboard('daily', 'coins', 10);
  assert.equal(board[0].username, 'sara'); assert.equal(board[0].coins, 30);
  assert.equal(await store.size(), 2);
});

test('SYNTHETIC server HTTP: health/diagnostics/auth/dedupe/supporters/simulated filter', async () => {
  let r = await fetch(`${base}/health`);
  let body = await r.json();
  assert.equal(body.ok, true); assert.equal(body.store, 'memory');
  assert.equal(body.persistence, 'memory');

  r = await fetch(`${base}/api/diagnostics`);
  body = await r.json();
  assert.equal(body.ok, true); assert.ok(body.sessionId);

  const event = {
    id: 'synthetic-http-1', platform: 'tiktok', type: 'gift', simulated: false,
    user: { userId: 'u9', username: 'synthetic_fan' },
    gift: { name: 'Rose', count: 2, coins: 5, repeatEnd: true },
  };
  r = await fetch(`${base}/api/events`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(event),
  });
  assert.equal(r.status, 401); // no API key

  const headers = { 'content-type': 'application/json', 'x-api-key': 'synthetic-test-key' };
  r = await fetch(`${base}/api/events`, { method: 'POST', headers, body: JSON.stringify(event) });
  body = await r.json();
  assert.equal(r.status, 201); assert.equal(body.accepted, 1); assert.equal(body.duplicates, 0);

  r = await fetch(`${base}/api/events`, { method: 'POST', headers, body: JSON.stringify(event) });
  body = await r.json();
  assert.equal(body.accepted, 0); assert.equal(body.duplicates, 1);

  r = await fetch(`${base}/api/events`, {
    method: 'POST', headers,
    body: JSON.stringify({ platform: 'tiktok', type: 'bogus-type' }),
  });
  assert.equal(r.status, 400);

  const sim = { ...event, id: 'synthetic-http-sim', simulated: true, gift: { name: 'Rose', count: 100, coins: 5, repeatEnd: true } };
  r = await fetch(`${base}/api/events`, { method: 'POST', headers, body: JSON.stringify(sim) });
  assert.equal((await r.json()).accepted, 1);

  r = await fetch(`${base}/api/supporters?period=session&metric=coins`);
  body = await r.json();
  assert.equal(body.entries[0].username, 'synthetic_fan');
  assert.equal(body.entries[0].coins, 10); // simulated 500 excluded

  r = await fetch(`${base}/api/events`);
  body = await r.json();
  assert.ok(body.events.every((e) => e.simulated === false));
  r = await fetch(`${base}/api/events?simulated=true`);
  body = await r.json();
  assert.equal(body.count, 1); assert.equal(body.events[0].simulated, true);

  r = await fetch(`${base}/api/leaderboard?period=all-time`);
  assert.equal(r.status, 200);
  r = await fetch(`${base}/api/supporters?period=bogus`);
  assert.equal(r.status, 400);

  r = await fetch(`${base}/health`, { headers: { origin: 'https://evil.example' } });
  assert.equal(r.headers.get('access-control-allow-origin'), null);
});
