import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeEvent } from "../dist/normalize.js";
import { InMemoryStore, periodStart } from "../dist/store.js";
import { isAuthorized, allowedOrigins } from "../dist/security.js";

test("normalize: defaults, seconds timestamp, gift coins are per-gift value", () => {
  const e = normalizeEvent({ platform: "TikTok", type: "gift", timestamp: 1735689600,
    user: { userId: 42, username: "sara" }, gift: { name: "Rose", count: 3, coins: 30 } });
  assert.equal(e.platform, "tiktok"); assert.equal(e.timestamp, 1735689600000);
  assert.equal(e.user.userId, "42"); assert.equal(e.gift.coins, 30); assert.equal(e.gift.count, 3);
  assert.equal(e.amount, 90); assert.equal(e.giftCoins, 90); assert.equal(e.simulated, false);
  assert.equal(e.username, "sara"); assert.equal(e.giftName, "Rose"); assert.equal(e.giftCount, 3);
  const bad = normalizeEvent({ platform: "nope", type: "nope", user: { avatarUrl: "javascript:alert(1)" } });
  assert.equal(bad.platform, "unknown"); assert.equal(bad.type, "custom"); assert.equal(bad.user.avatarUrl, undefined);
  assert.equal(bad.username, undefined); // no invented anonymous user
  assert.throws(() => normalizeEvent("x"));
});

test("leaderboard periods (UTC) and metrics", async () => {
  const s = new InMemoryStore(100);
  const now = Date.UTC(2026, 0, 15, 12); // Thursday
  const gift = (user, coins, count, ts) => s.addEvent(normalizeEvent(
    { platform: "tiktok", type: "gift", timestamp: ts, user: { userId: user, username: user }, gift: { coins, count } }));
  await gift("a", 100, 2, now); await gift("b", 10, 5, now); // 50 coins total, 5 gifts
  await gift("a", 1000, 1, Date.UTC(2025, 11, 1)); // last month: all-time only
  assert.equal((await s.leaderboard("daily", "coins", 10, now))[0].username, "a");
  assert.equal((await s.leaderboard("daily", "giftCount", 10, now))[0].username, "b");
  assert.equal((await s.leaderboard("monthly", "coins", 10, now)).find((e) => e.username === "a").coins, 200);
  assert.equal((await s.leaderboard("all", "coins", 10, now)).find((e) => e.username === "a").coins, 1200);
  assert.equal(periodStart("weekly", now), Date.UTC(2026, 0, 12)); // Monday
});

test("dedupe, gift streak, simulated separation, session vs historical", async () => {
  const s = new InMemoryStore(100);
  const gift = (id, count, repeatEnd, extra = {}) => normalizeEvent({
    id, platform: "tiktok", type: "gift", user: { userId: "u1", username: "sara" },
    gift: { name: "Rose", count, coins: 10, repeatEnd }, ...extra,
  });
  assert.equal(await s.addEvent(gift("g1", 1, false)), true); // streak step: not counted
  assert.equal(await s.addEvent(gift("g2", 2, false)), true);
  assert.equal(await s.addEvent(gift("g3", 3, true)), true); // final cumulative: 30 coins
  assert.equal(await s.addEvent(gift("g3", 3, true)), false); // duplicate id
  assert.equal(await s.addEvent(gift("sim1", 99, true, { simulated: true })), true);
  const session = await s.leaderboard("session", "coins", 10);
  assert.equal(session[0].coins, 30); assert.equal(session[0].giftCount, 3);
  assert.equal((await s.listEvents(10, { simulated: false })).length, 3);
  assert.equal((await s.listEvents(10, { simulated: true })).length, 1);
  await s.startSession();
  assert.equal((await s.leaderboard("session", "coins", 10)).length, 0);
  assert.equal((await s.leaderboard("all", "coins", 10))[0].coins, 30); // historical kept
});

test("ring buffer evicts oldest; auth is exact; CORS defaults are allowlist-only", async () => {
  const s = new InMemoryStore(10);
  for (let i = 0; i < 15; i++) {
    await s.addEvent(normalizeEvent({ type: "chat", message: String(i), user: { username: "u" } }));
  }
  assert.equal(await s.size(), 10); assert.equal((await s.listEvents(1))[0].message, "14");
  const req = (h) => ({ headers: h });
  assert.equal(isAuthorized(req({ "x-api-key": "secret" }), ["secret"]), true);
  assert.equal(isAuthorized(req({ authorization: "Bearer secret" }), ["secret"]), true);
  assert.equal(isAuthorized(req({ "x-api-key": "secre" }), ["secret"]), false);
  assert.deepEqual(allowedOrigins({ NODE_ENV: "production" }),
    ["https://dzoverly.online", "https://www.dzoverly.online"]);
  assert.ok(allowedOrigins({}).some((o) => o.includes("localhost")));
  assert.ok(!allowedOrigins({}).includes("*"));
});
