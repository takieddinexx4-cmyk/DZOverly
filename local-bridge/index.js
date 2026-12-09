'use strict';
/**
 * DZOverlay local bridge — runs on the streamer's PC (default
 * http://127.0.0.1:4000).
 *
 * Contract
 *   HTTP  GET  /health /status /api/connection /api/diagnostics
 *              /api/supporters?period=session|daily|weekly|monthly|all
 *         POST /api/connect {username} | /api/disconnect | /api/reconnect
 *   Socket.IO
 *         client -> connect_tiktok {username} | disconnect_tiktok
 *         server -> connection_status (same shape as GET /api/connection)
 *                   stream_event (unified event, simulated:false)
 *                   bridge_status / tiktok_event (legacy names, same
 *                   payloads — clients listening to both names MUST
 *                   dedupe by event id)
 *
 * TikTok access uses the unofficial third-party `tiktok-live-connector`
 * package. There is no official TikTok LIVE events API for third parties;
 * connection is by public @username only (no TikTok password) and may
 * break whenever TikTok or the sign service changes. isLive is true only
 * after the connector confirms the room connection.
 *
 * Config via env (see .env.example): PORT, HOST, ALLOWED_ORIGINS,
 * TIKTOK_SIGN_API_KEY, reconnect/heartbeat/rate-limit tuning. No secrets
 * in code. CORS is an allowlist (default: localhost any port +
 * dzoverly.online), never `*`.
 */
const http = require('http');
const { Server } = require('socket.io');
const { Bridge } = require('./lib/bridge');
const { validateUsername } = require('./lib/normalize');

const intEnv = (env, name, dflt) => {
  const n = Number(env[name]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : dflt;
};

function parseAllowedOrigins(env) {
  const raw = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return raw.length ? raw : null; // null -> built-in defaults below
}

function originAllowed(origin, allowlist) {
  if (!origin) return true; // non-browser clients send no Origin
  if (allowlist) return allowlist.includes(origin);
  try {
    const u = new URL(origin);
    if ((u.hostname === 'localhost' || u.hostname === '127.0.0.1')
      && (u.protocol === 'http:' || u.protocol === 'https:')) return true;
    return u.protocol === 'https:'
      && (u.hostname === 'dzoverly.online' || u.hostname === 'www.dzoverly.online');
  } catch { return false; }
}

class RateLimiter {
  constructor(windowMs, max) { this.windowMs = windowMs; this.max = max; this.hits = new Map(); }
  check(key, now = Date.now()) {
    if (this.hits.size > 10000) {
      for (const [k, v] of this.hits) if (now >= v.resetAt) this.hits.delete(k);
    }
    const h = this.hits.get(key);
    if (!h || now >= h.resetAt) { this.hits.set(key, { count: 1, resetAt: now + this.windowMs }); return true; }
    return ++h.count <= this.max;
  }
}

let connectorClassPromise = null;
function loadConnectorClass() {
  if (!connectorClassPromise) {
    connectorClassPromise = import('tiktok-live-connector').then((mod) => {
      const Cls = mod.TikTokLiveConnection || mod.WebcastPushConnection || mod.default;
      if (typeof Cls !== 'function') throw new Error('tiktok-live-connector: no connection class exported');
      return Cls;
    }).catch((err) => { connectorClassPromise = null; throw err; });
  }
  return connectorClassPromise;
}

function connectorVersion() {
  try { return require('tiktok-live-connector/package.json').version || null; }
  catch { return null; }
}

function defaultConnectorFactory(env) {
  const signApiKey = env.TIKTOK_SIGN_API_KEY || env.EULER_API_KEY || undefined;
  return async (username) => {
    const TikTokLiveConnection = await loadConnectorClass();
    return new TikTokLiveConnection(username, {
      enableExtendedGiftInfo: true,
      processInitialData: false, // avoid replaying stale events as new
      fetchRoomInfoOnConnect: true,
      ...(signApiKey ? { signApiKey } : {}),
    });
  };
}

function createBridgeServer({ env = process.env, connectorFactory, logger = console } = {}) {
  const allowlist = parseAllowedOrigins(env);
  const startedAt = Date.now();
  const postLimiter = new RateLimiter(
    intEnv(env, 'RATE_LIMIT_WINDOW_MS', 60000), intEnv(env, 'RATE_LIMIT_MAX', 60),
  );

  let io = null;
  const bridge = new Bridge({
    connectorFactory: connectorFactory || defaultConnectorFactory(env),
    logger,
    reconnectBaseMs: intEnv(env, 'RECONNECT_BASE_MS', 2000),
    reconnectMaxMs: intEnv(env, 'RECONNECT_MAX_MS', 60000),
    maxReconnectAttempts: intEnv(env, 'RECONNECT_MAX_ATTEMPTS', 10),
    offlineRetryMs: intEnv(env, 'OFFLINE_RETRY_MS', 30000),
    heartbeatMs: intEnv(env, 'HEARTBEAT_MS', 15000),
    onStatus: (status) => {
      if (!io) return;
      io.emit('connection_status', status);
      io.emit('bridge_status', {
        status: status.legacyStatus,
        state: status.state,
        username: status.username || '',
        isLive: status.isLive,
        ...(status.lastError ? { error: status.lastError.message, message: status.lastError.message } : {}),
        timestamp: status.timestamp,
      });
    },
    onEvent: (ev) => {
      if (!io) return;
      io.emit('stream_event', ev);
      io.emit('tiktok_event', ev); // legacy name; dedupe by ev.id
    },
  });

  function sendJson(req, res, code, body) {
    const origin = req.headers.origin;
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    };
    if (origin && originAllowed(origin, allowlist)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers.Vary = 'Origin';
    }
    res.writeHead(code, headers);
    res.end(JSON.stringify(body));
  }

  async function readJson(req) {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > 16384) throw Object.assign(new Error('body too large'), { status: 413 });
      chunks.push(c);
    }
    if (!size) return {};
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { throw Object.assign(new Error('invalid JSON'), { status: 400 }); }
  }

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const path = url.pathname.replace(/\/+$/, '') || '/';
      if (req.method === 'OPTIONS') {
        if (origin && !originAllowed(origin, allowlist)) {
          return sendJson(req, res, 403, { ok: false, error: 'origin not allowed' });
        }
        res.writeHead(204, {
          ...(origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}),
          'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
          'Access-Control-Allow-Headers': 'content-type',
          'Access-Control-Max-Age': '600',
        });
        return res.end();
      }
      if (req.method === 'GET' && (path === '/health' || path === '/')) {
        const s = bridge.getStatus();
        return sendJson(req, res, 200, {
          ok: true, service: 'dzoverlay-local-bridge',
          state: s.state, status: s.legacyStatus, isLive: s.isLive,
          username: s.username, uptime: Math.floor((Date.now() - startedAt) / 1000),
          uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
          timestamp: Date.now(),
        });
      }
      if (req.method === 'GET' && (path === '/status' || path === '/api/connection')) {
        return sendJson(req, res, 200, bridge.getStatus());
      }
      if (req.method === 'GET' && path === '/api/diagnostics') {
        return sendJson(req, res, 200, bridge.getDiagnostics({
          connector: {
            package: 'tiktok-live-connector',
            version: connectorVersion(),
            official: false,
            note: 'Unofficial third-party connector; no official TikTok LIVE events API. May break when TikTok or the sign service changes.',
          },
          node: process.version,
          cors: allowlist ? { mode: 'env-allowlist', origins: allowlist }
            : { mode: 'default', origins: ['http://localhost:*', 'http://127.0.0.1:*', 'https://dzoverly.online', 'https://www.dzoverly.online'] },
        }));
      }
      if (req.method === 'GET' && path === '/api/supporters') {
        const periodParam = url.searchParams.get('period') || 'session';
        const period = periodParam === 'top' ? 'session'
          : periodParam === 'all-time' ? 'all' : periodParam;
        if (!['session', 'daily', 'weekly', 'monthly', 'all'].includes(period)) {
          return sendJson(req, res, 400, { ok: false, error: 'period must be session|daily|weekly|monthly|all' });
        }
        const metric = url.searchParams.get('metric') || 'coins';
        const limit = Math.min(100, Math.max(1, intEnv({ v: url.searchParams.get('limit') }, 'v', 20)));
        const s = bridge.supporters();
        return sendJson(req, res, 200, {
          ok: true, username: bridge.username || bridge.lastUsername,
          period, metric, simulated: false,
          entries: s ? s.leaderboard(period, metric, limit) : [],
        });
      }
      if (req.method === 'POST'
        && ['/api/connect', '/api/disconnect', '/api/reconnect'].includes(path)) {
        const ip = req.socket.remoteAddress || 'unknown';
        if (!postLimiter.check(ip)) {
          return sendJson(req, res, 429, { ok: false, error: 'rate limit exceeded', code: 'RATE_LIMITED' });
        }
        const body = await readJson(req);
        try {
          if (path === '/api/connect') {
            if (!validateUsername(body?.username)) {
              return sendJson(req, res, 400, { ok: false, error: 'invalid TikTok username', code: 'INVALID_USERNAME' });
            }
            const status = await bridge.connect(body.username);
            return sendJson(req, res, 202, { ok: true, connection: status });
          }
          if (path === '/api/disconnect') {
            const status = await bridge.disconnect();
            return sendJson(req, res, 200, { ok: true, connection: status });
          }
          const status = await bridge.reconnect(body?.username);
          return sendJson(req, res, 202, { ok: true, connection: status });
        } catch (err) {
          if (err.code === 'INVALID_USERNAME') {
            return sendJson(req, res, 400, { ok: false, error: err.message, code: err.code });
          }
          throw err;
        }
      }
      return sendJson(req, res, 404, {
        ok: false, error: 'not found',
        routes: ['GET /health', 'GET /status', 'GET /api/connection', 'GET /api/diagnostics',
          'GET /api/supporters?period=session|daily|weekly|monthly|all',
          'POST /api/connect {username}', 'POST /api/disconnect', 'POST /api/reconnect'],
      });
    } catch (err) {
      const code = err.status || 500;
      if (code === 500) logger.error?.('[bridge] http error:', err);
      return sendJson(req, res, code, { ok: false, error: code === 500 ? 'internal error' : err.message });
    }
  });

  io = new Server(server, {
    cors: {
      origin: (origin, cb) => cb(null, originAllowed(origin, allowlist)),
      methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 16384,
  });

  io.on('connection', (socket) => {
    bridge.setSocketClients(io.engine.clientsCount);
    socket.emit('connection_status', bridge.getStatus());
    const s = bridge.getStatus();
    socket.emit('bridge_status', {
      status: s.legacyStatus, state: s.state, username: s.username || '',
      isLive: s.isLive, timestamp: s.timestamp,
    });
    const socketLimiter = new RateLimiter(60000, intEnv(env, 'SOCKET_RATE_LIMIT_MAX', 20));
    socket.on('connect_tiktok', async (payload, ack) => {
      const reply = (body) => { if (typeof ack === 'function') ack(body); };
      if (!socketLimiter.check(socket.id)) {
        socket.emit('connection_status', {
          ...bridge.getStatus(),
          lastError: { code: 'RATE_LIMITED', message: 'too many connect requests', at: Date.now() },
        });
        return reply({ ok: false, error: 'rate limit exceeded', code: 'RATE_LIMITED' });
      }
      try {
        const status = await bridge.connect(payload?.username);
        reply({ ok: true, connection: status });
      } catch (err) {
        socket.emit('connection_status', {
          ...bridge.getStatus(),
          lastError: { code: err.code || 'CONNECTION_ERROR', message: err.message, at: Date.now() },
        });
        reply({ ok: false, error: err.message, code: err.code || 'CONNECTION_ERROR' });
      }
    });
    socket.on('disconnect_tiktok', async (_payload, ack) => {
      const status = await bridge.disconnect();
      if (typeof ack === 'function') ack({ ok: true, connection: status });
    });
    socket.on('disconnect', () => {
      // Defer: clientsCount updates after this handler.
      setImmediate(() => bridge.setSocketClients(io.engine.clientsCount));
    });
  });

  return {
    server, io, bridge,
    listen(port = intEnv(env, 'PORT', 4000), host = env.HOST || '127.0.0.1') {
      return new Promise((resolve) => {
        server.listen(port, host, () => resolve(server.address()));
      });
    },
    async close() {
      await bridge.close();
      await new Promise((resolve) => io.close(() => resolve()));
      if (server.listening) await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

if (require.main === module) {
  const app = createBridgeServer();
  const port = intEnv(process.env, 'PORT', 4000);
  const host = process.env.HOST || '127.0.0.1';
  app.listen(port, host).then(() => {
    console.log(`[bridge] DZOverlay local bridge on http://${host}:${port} (GET /health, /api/connection)`);
    console.log('[bridge] TikTok via unofficial tiktok-live-connector; isLive only after room confirmation.');
  });
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => { app.close().finally(() => process.exit(0)); });
  }
}

module.exports = { createBridgeServer, originAllowed, RateLimiter };
