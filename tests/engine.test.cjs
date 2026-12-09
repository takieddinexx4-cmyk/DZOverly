const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeEvent } = require('../.test-build/engine/types.js');
const { validateAvatarUrl, AvatarResolver, initialsFor } = require('../.test-build/engine/avatar.js');
const { EventManager } = require('../.test-build/engine/eventManager.js');
const { aggregateLeaderboard } = require('../.test-build/engine/leaderboard.js');
const { makeSimulatedEvent, simulatedBurst } = require('../.test-build/engine/simulator.js');
const { WIDGET_REGISTRY, FLAGSHIP_WIDGETS, DZ_ROADMAP } = require('../.test-build/widget-library/registry.js');

test('normalizes legacy payload and keeps real avatar/userId', () => {
  const ev = normalizeEvent({
    type: 'gift', username: '@lina', nickname: 'Lina', userId: '42',
    avatarUrl: 'https://cdn.example.com/a.png', giftName: 'Rose',
    diamondCount: 1, repeatCount: 5, repeatEnd: true, timestamp: 1000,
  }, 'tiktok');
  assert.equal(ev.user.username, 'lina');
  assert.equal(ev.user.displayName, 'Lina');
  assert.equal(ev.user.userId, '42');
  assert.equal(ev.user.avatarUrl, 'https://cdn.example.com/a.png');
  assert.equal(ev.amount, 5);
  assert.equal(ev.gift.count, 5);
  assert.equal(normalizeEvent({ type: 'nope' }), null);
  assert.equal(normalizeEvent(null), null);
});

test('avatar validation: https only, no credentials; initials fallback', () => {
  assert.equal(validateAvatarUrl('http://x.example/a.png'), undefined);
  assert.equal(validateAvatarUrl('https://user:pass@x.example/a.png'), undefined);
  assert.equal(validateAvatarUrl('not a url'), undefined);
  assert.ok(validateAvatarUrl('https://cdn.example.com/a.png'));
  const r = new AvatarResolver(1000, 2);
  const u = { platform: 'tiktok', userId: '1', username: 'lina', displayName: 'Lina Queen' };
  assert.deepEqual(r.resolve(u), { kind: 'initials', initials: 'LQ' });
  assert.equal(initialsFor({ displayName: '', username: 'sara' }), 'SA');
  const withPic = { ...u, avatarUrl: 'https://cdn.example.com/a.png' };
  assert.equal(r.resolve(withPic).kind, 'image');
  // cached even if a later event omits the picture
  assert.equal(r.resolve(u).kind, 'image');
  r.invalidate(u);
  assert.equal(r.resolve(u).kind, 'initials');
});

test('event manager: dedupe, gift streak hold, priority order, like coalesce', () => {
  let now = 1000;
  const m = new EventManager({ now: () => now });
  const seen = [];
  m.subscribe((e) => seen.push(e));
  const gift = (id, repeatEnd, count) => normalizeEvent({
    id, type: 'gift', username: 'a', userId: '1', giftId: 'rose', giftName: 'Rose',
    diamondCount: 1, repeatCount: count, repeatEnd, timestamp: now,
  }, 'tiktok');
  assert.equal(m.push(gift('g1', false, 1)), 'held-streak');
  assert.equal(m.push(gift('g2', false, 2)), 'held-streak');
  assert.equal(m.push(gift('g3', true, 3)), 'queued');
  assert.equal(m.push(gift('g3', true, 3)), 'duplicate');
  const like = normalizeEvent({ id: 'l1', type: 'like', username: 'b', userId: '2', amount: 5, timestamp: now }, 'tiktok');
  const follow = normalizeEvent({ id: 'f1', type: 'follow', username: 'c', userId: '3', timestamp: now }, 'tiktok');
  m.push(like); m.push(follow);
  const like2 = normalizeEvent({ id: 'l2', type: 'like', username: 'b', userId: '2', amount: 7, timestamp: now }, 'tiktok');
  assert.equal(m.push(like2), 'coalesced');
  m.process();
  assert.deepEqual(seen.map((e) => e.type), ['gift', 'follow', 'like']); // priority order
  assert.equal(seen[0].gift.count, 3); // streak emitted once with final count
  assert.equal(seen[2].amount, 12); // coalesced likes
});

test('leaderboard buckets by period and metric', () => {
  const now = Date.now();
  const mk = (userId, name, coins, ts) => normalizeEvent({
    type: 'gift', username: name, nickname: name, userId, giftName: 'Rose',
    diamondCount: coins, repeatCount: 1, repeatEnd: true, timestamp: ts,
    avatarUrl: `https://cdn.example.com/${userId}.png`,
  }, 'tiktok');
  const events = [mk('1', 'Lina', 100, now), mk('2', 'Khaled', 50, now), mk('2', 'Khaled', 500, now - 40 * 86400000)];
  const daily = aggregateLeaderboard(events, 'daily', 'giftValue', now);
  assert.equal(daily[0].user.displayName, 'Lina');
  assert.equal(daily[0].user.avatarUrl, 'https://cdn.example.com/1.png');
  const all = aggregateLeaderboard(events, 'all', 'giftValue', now);
  assert.equal(all[0].user.displayName, 'Khaled');
  assert.equal(all[0].giftValue, 550);
  const likes = [
    normalizeEvent({ type: 'like', username: 'a', userId: '1', amount: 30, timestamp: now }, 'tiktok'),
    normalizeEvent({ type: 'like', username: 'b', userId: '2', amount: 80, timestamp: now }, 'tiktok'),
    normalizeEvent({ type: 'like', username: 'a', userId: '1', amount: 60, timestamp: now }, 'tiktok'),
  ];
  const byLikes = aggregateLeaderboard(likes, 'all', 'likeCount', now);
  assert.equal(byLikes[0].user.userId, '1');
  assert.equal(byLikes[0].likeCount, 90);
});

test('simulator is labelled and includes missing/invalid avatar cases', () => {
  const burst = simulatedBurst();
  assert.ok(burst.every((e) => e.simulated && e.platform === 'simulator'));
  assert.ok(burst.some((e) => !e.user.avatarUrl));
  assert.ok(burst.some((e) => e.user.avatarUrl && !validateAvatarUrl(e.user.avatarUrl)));
  assert.equal(makeSimulatedEvent('follow').type, 'follow');
  const chat = makeSimulatedEvent('chat');
  assert.equal(chat.type, 'chat');
  assert.ok(chat.message && chat.message.length > 10, 'simulator chat carries a comment');
  assert.ok(chat.simulated, 'simulator chat labelled simulated');
});

test('registry contains only finished flagship artwork widgets (old designs purged)', () => {
  assert.deepEqual(WIDGET_REGISTRY.map((w) => w.id), FLAGSHIP_WIDGETS.map((w) => w.id));
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz01-ice-dragon-follow'), 'DZ-01 present');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz02-royal-gold-gift'), 'DZ-02 present');
  assert.equal(WIDGET_REGISTRY.length, 17, 'library count = 17 finished designs');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz05-diamond-podium-top-supporters'), 'DZ-05 present');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz06-live-ranking-bars'), 'DZ-06 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-06'), 'DZ-06 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz07-gift-goal'), 'DZ-07 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-07'), 'DZ-07 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz08-heart-me-goal'), 'DZ-08 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-08'), 'DZ-08 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz09-total-followers'), 'DZ-09 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-09'), 'DZ-09 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz10-social-accounts-card'), 'DZ-10 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-10'), 'DZ-10 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz11-live-timer'), 'DZ-11 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-11'), 'DZ-11 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz12-comment-highlight'), 'DZ-12 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-12'), 'DZ-12 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz13-gaming-hud'), 'DZ-13 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-13'), 'DZ-13 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz14-phoenix-join'), 'DZ-14 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-14'), 'DZ-14 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz15-royal-gold-member'), 'DZ-15 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-15'), 'DZ-15 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz16-pink-love-follower'), 'DZ-16 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-16'), 'DZ-16 no longer roadmap');
  assert.ok(WIDGET_REGISTRY.some((w) => w.id === 'dz17-like-alert'), 'DZ-17 present');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-17'), 'DZ-17 no longer roadmap');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-02'), 'DZ-02 no longer roadmap');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-03'), 'DZ-03 no longer roadmap');
  assert.ok(!DZ_ROADMAP.some((r) => r.code === 'DZ-04'), 'DZ-04 no longer roadmap');
  assert.equal(new Set(WIDGET_REGISTRY.map((w) => w.id)).size, WIDGET_REGISTRY.length, 'unique ids');
  // No generated-matrix or old generic ids survive the purge.
  for (const w of WIDGET_REGISTRY) {
    assert.ok(w.id.startsWith('dz'), `non-flagship widget in registry: ${w.id}`);
    assert.ok(w.tags.includes('flagship'), `${w.id} not tagged flagship`);
  }
  // Roadmap entries are plans, never counted as templates.
  assert.equal(DZ_ROADMAP.length, 0, 'roadmap empty — DZ-01..DZ-17 complete');
  assert.ok(DZ_ROADMAP.every((r) => !WIDGET_REGISTRY.some((w) => w.id === r.code.toLowerCase())));
});
