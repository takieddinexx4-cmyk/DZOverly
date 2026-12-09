import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Server as SocketServer } from "socket.io";
import { isKnownPlatform, isKnownType, normalizeEvent, type StreamEvent } from "./normalize";
import { InMemoryStore, type Metric, type Period, type Store } from "./store";
import { createPostgresStore } from "./postgres";
import { allowedOrigins, apiKeys, clientIp, isAuthorized, originAllowed, RateLimiter } from "./security";

const int = (v: string | undefined, d: number): number => {
  const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : d;
};
const PORT = int(process.env.PORT, 3001);
const HOST = process.env.HOST ?? "0.0.0.0";
const ORIGINS = allowedOrigins();
const KEYS = apiKeys();
const ALLOW_ANON = process.env.ALLOW_UNAUTHENTICATED_WRITES === "true" && process.env.NODE_ENV !== "production";
const limiter = new RateLimiter(int(process.env.RATE_LIMIT_WINDOW_MS, 60_000), int(process.env.RATE_LIMIT_MAX, 300));
const writeLimiter = new RateLimiter(int(process.env.RATE_LIMIT_WINDOW_MS, 60_000), int(process.env.WRITE_RATE_LIMIT_MAX, 120));
const startedAt = Date.now();

// Store selection: PostgreSQL when DATABASE_URL is set and reachable,
// otherwise in-memory fallback so the server always runs. `storeReady`
// resolves once selection finished; routes await it.
let store: Store = new InMemoryStore(int(process.env.EVENT_BUFFER_SIZE, 5000));
let persistence = process.env.DATABASE_URL ? "postgres-connecting" : "memory";
const storeReady: Promise<Store> = (async () => {
  const pg = await createPostgresStore(process.env.DATABASE_URL);
  if (pg) { store = pg; persistence = "postgres"; }
  else if (process.env.DATABASE_URL) persistence = "memory-fallback (PostgreSQL unavailable)";
  return store;
})();

function send(res: ServerResponse, status: number, body: unknown, origin?: string): void {
  const headers: Record<string, string> = {
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff", "cache-control": "no-store",
  };
  if (origin && ORIGINS.includes(origin)) {
    headers["access-control-allow-origin"] = origin; headers.vary = "Origin";
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(body));
}
const clampLimit = (v: string | null, d: number, max: number): number =>
  Math.min(max, Math.max(1, int(v ?? undefined, d)));

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 262_144) throw Object.assign(new Error("body too large"), { status: 413 });
    chunks.push(c as Buffer);
  }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("invalid JSON"), { status: 400 }); }
}

function parsePeriod(v: string | null): Period | null {
  const p = v ?? "all";
  if (p === "top" || p === "session") return "session";
  if (p === "all-time") return "all";
  return (["daily", "weekly", "monthly", "all"].includes(p) ? p : null) as Period | null;
}
function parseMetric(v: string | null): Metric {
  const m = v ?? "coins";
  return m === "count" || m === "eventCount" ? "count"
    : m === "giftCount" || m === "gifts" ? "giftCount"
      : m === "likes" ? "likes" : "coins";
}
function requireWriteAuth(req: IncomingMessage, res: ServerResponse, origin?: string): boolean {
  if (!writeLimiter.check(clientIp(req))) {
    send(res, 429, { error: "write rate limit exceeded" }, origin); return false;
  }
  if (!KEYS.length && !ALLOW_ANON) {
    send(res, 503, { error: "writes disabled: set API_KEY (or ALLOW_UNAUTHENTICATED_WRITES=true outside production)" }, origin);
    return false;
  }
  if (KEYS.length && !isAuthorized(req, KEYS)) {
    send(res, 401, { error: "unauthorized: send x-api-key or Authorization: Bearer <key>" }, origin);
    return false;
  }
  return true;
}

const httpServer = createServer(async (req, res) => {
  const origin = req.headers.origin;
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (!limiter.check(clientIp(req))) return send(res, 429, { error: "rate limit exceeded" }, origin);
    if (req.method === "OPTIONS") {
      if (origin && !originAllowed(origin, ORIGINS)) return send(res, 403, { error: "origin not allowed" });
      res.writeHead(204, {
        ...(origin ? { "access-control-allow-origin": origin, vary: "Origin" } : {}),
        "access-control-allow-methods": "GET,POST,OPTIONS",
        "access-control-allow-headers": "content-type,x-api-key,authorization",
        "access-control-max-age": "600",
      });
      return res.end();
    }
    const s = await storeReady;
    if (req.method === "GET" && (path === "/health" || path === "/")) {
      return send(res, 200, {
        ok: true, status: "ok", service: "dzooverlay-server", store: s.kind,
        persistence, sessionId: s.sessionId,
        bufferedEvents: await s.size(),
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000), timestamp: Date.now(),
      }, origin);
    }
    if (req.method === "GET" && path === "/api/diagnostics") {
      return send(res, 200, {
        ok: true, service: "dzooverlay-server", store: s.kind, persistence,
        sessionId: s.sessionId, bufferedEvents: await s.size(),
        socketClients: io.engine.clientsCount,
        origins: ORIGINS,
        auth: KEYS.length ? "api-key" : ALLOW_ANON ? "UNAUTHENTICATED (dev only)" : "writes disabled",
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000), timestamp: Date.now(),
        note: persistence === "postgres"
          ? "Events/supporters durable in PostgreSQL."
          : "In-memory store: data lost on restart. Set DATABASE_URL for PostgreSQL durability.",
      }, origin);
    }
    if (req.method === "GET" && path === "/api/events") {
      // Real events by default; simulated data is separate and opt-in.
      const simParam = url.searchParams.get("simulated");
      const simulated = simParam === "all" ? undefined : simParam === "true";
      const events = await s.listEvents(clampLimit(url.searchParams.get("limit"), 50, 500), {
        type: url.searchParams.get("type") ?? undefined,
        platform: url.searchParams.get("platform") ?? undefined,
        simulated,
      });
      return send(res, 200, { events, count: events.length, simulated: simParam ?? "false" }, origin);
    }
    if (req.method === "GET" && (path === "/api/leaderboard" || path === "/api/supporters")) {
      const period = parsePeriod(url.searchParams.get("period"));
      if (!period) {
        return send(res, 400, { error: "period must be session|daily|weekly|monthly|all" }, origin);
      }
      const metric = parseMetric(url.searchParams.get("metric"));
      const entries = await s.leaderboard(period, metric, clampLimit(url.searchParams.get("limit"), 20, 100));
      return send(res, 200, { period, metric, simulated: false, sessionId: s.sessionId, entries }, origin);
    }
    if (req.method === "POST" && path === "/api/session/start") {
      if (!requireWriteAuth(req, res, origin)) return;
      const sessionId = await s.startSession();
      return send(res, 201, { ok: true, sessionId }, origin);
    }
    if (req.method === "POST" && path === "/api/events") {
      if (!requireWriteAuth(req, res, origin)) return;
      const body = await readJson(req);
      const list: unknown[] = Array.isArray(body) ? body
        : Array.isArray((body as { events?: unknown }).events)
          ? (body as { events: unknown[] }).events : [body];
      if (!list.length || list.length > 100) {
        return send(res, 400, { error: "send one event, an array, or {events:[...]} (max 100)" }, origin);
      }
      for (const item of list) {
        const e = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        if (!isKnownType(e.type)) {
          return send(res, 400, { error: `invalid event type: ${String(e.type ?? "(missing)")}` }, origin);
        }
        if (e.platform !== undefined && !isKnownPlatform(e.platform)) {
          return send(res, 400, { error: `invalid platform: ${String(e.platform)}` }, origin);
        }
      }
      let events: StreamEvent[];
      try {
        events = list.map((e) => normalizeEvent(e, { includeRaw: process.env.INCLUDE_RAW === "true" }));
      } catch (e) {
        return send(res, 400, { error: e instanceof Error ? e.message : "invalid event" }, origin);
      }
      const accepted: StreamEvent[] = [];
      let duplicates = 0;
      for (const ev of events) {
        if (await s.addEvent(ev)) {
          accepted.push(ev);
          io.emit("stream_event", ev);
          io.emit("tiktok_event", ev); // legacy name; clients must dedupe by ev.id
        } else {
          duplicates++; // duplicate id: stored/counted/broadcast exactly once
        }
      }
      return send(res, 201, { ok: true, accepted: accepted.length, duplicates, events: accepted }, origin);
    }
    return send(res, 404, {
      error: "not found",
      routes: ["GET /health", "GET /api/diagnostics", "GET /api/events?limit=&simulated=false|true|all",
        "GET /api/supporters?period=session|daily|weekly|monthly|all&metric=coins|giftCount|count|likes",
        "GET /api/leaderboard (alias)", "POST /api/events (auth)", "POST /api/session/start (auth)"],
    }, origin);
  } catch (e) {
    const status = (e as { status?: number }).status ?? 500;
    if (status === 500) console.error(e);
    return send(res, status, { error: e instanceof Error ? e.message : "internal error" }, origin);
  }
});

const io = new SocketServer(httpServer, {
  cors: { origin: (origin, cb) => cb(null, originAllowed(origin, ORIGINS)), methods: ["GET", "POST"] },
  maxHttpBufferSize: 262_144,
});
io.on("connection", (socket) => {
  socket.emit("connected", { ok: true, timestamp: Date.now() });
  // No unauthenticated socket writes: producers must POST /api/events with the API key.
});

if (require.main === module) {
  storeReady.then((s) => {
    httpServer.listen(PORT, HOST, () => {
      console.log(`dzooverlay-server listening on http://${HOST}:${PORT} store=${s.kind} persistence=${persistence} origins=${ORIGINS.join(",")} auth=${KEYS.length ? "api-key" : ALLOW_ANON ? "UNAUTHENTICATED (dev only)" : "writes disabled"}`);
    });
  });
  for (const sig of ["SIGTERM", "SIGINT"] as const) {
    process.on(sig, () => {
      io.close();
      httpServer.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 5000).unref();
    });
  }
}
export { httpServer, io, storeReady };
export const getStore = (): Store => store;
