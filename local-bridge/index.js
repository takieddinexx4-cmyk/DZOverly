'use strict';
/**
 * DZOverlay bridge — local (default http://127.0.0.1:4000) or hosted as a
 * permanent HTTPS service behind a platform TLS terminator (Render,
 * Docker, cPanel/Passenger — see README.md, Dockerfile, ../render.yaml,
 * app.js). The process itself speaks plain HTTP/WebSocket; HTTPS is
 * provided by the hosting platform in front of it.
 *
 * Rooms: one Socket.IO room per TikTok username, ONE shared TikTok
 * connection per room. A client joins by emitting connect_tiktok
 * {username} (legacy name, unchanged) or join_room {username}; it then
 * receives only that room's connection_status / stream_event. Joining a
 * room that is already connecting/connected/offline-polling never spawns
 * a second TikTok connection. disconnect_tiktok leaves the room; the
 * TikTok connection is torn down only when the last member leaves
 * (transport disconnects get an empty-room grace period first).
 *
 * Backward compatibility (local single-user client): event names and the
 * connection_status shape/states are unchanged, legacy bridge_status /
 * tiktok_event aliases are still emitted, REST endpoints without a
 * username act on the sole active room, and a socket that has never
 * joined a room still receives the sole room's status/events.
 *
 * Contract
 *   HTTP  GET  /health /status /api/connection /api/diagnostics
 *              /api/supporters?period=session|daily|weekly|monthly|all
 *              (all accept ?username= to address one room)
 *         POST /api/connect {username} | /api/disconnect {username?}
 *              | /api/reconnect {username?}
 *   Socket.IO
 *         client -> connect_tiktok {username} | join_room {username,
 *                   connect?} | leave_room {username?}
 *                   | disconnect_tiktok {username?}
 *         server -> connection_status (same shape as GET /api/connection,
 *                   plus room/clients) | stream_event (unified event,
 *                   simulated:false, plus room/streamerUsername)
 *                   bridge_status / tiktok_event (legacy names, same
 *                   payloads — clients listening to both names MUST
 *                   dedupe by event id)
 *
 * TikTok access uses the unofficial third-party `tiktok-live-connector`
 * package. There is no official TikTok LIVE events API for third parties;
 * connection is by public @username only (no TikTok password) and may
 * break whenever TikTok or the sign service changes. isLive is true only
 * after the connector confirms the room connection. The bridge forwards
 * only values TikTok supplied and never generates simulated events.
 *
 * Base path: with BASE_PATH=/widget the bridge runs under a path on the
 * main domain (https://dzoverly.online/widget — cPanel Setup Node.js App
 * with Application URL dzoverly.online + path "widget", no subdomain and
 * no extra SSL certificate needed). LiteSpeed/Passenger may forward the
 * full prefixed path or strip the prefix, so every route is accepted
 * BOTH prefixed and bare, and Socket.IO listens on /widget/socket.io/
 * AND /socket.io/ with events broadcast across both. /widget is always
 * an accepted prefix, even without BASE_PATH set.
 *
 * Config via env (see .env.example): PORT (numeric, or a unix-socket path
 * for Passenger), HOST, BASE_PATH, ALLOWED_ORIGINS, TRUST_PROXY,
 * room/client/rate limits, TIKTOK_SIGN_API_KEY, reconnect/heartbeat
 * tuning. No secrets in
 * code. CORS is an allowlist (defaults: https://dzoverly.online + www +
 * localhost any port for development; ALLOWED_ORIGINS adds more), never `*`.
 */
const fs = require('fs');
const http = require('http');
const { Server } = require('socket.io');
const { RoomManager, roomName } = require('./lib/rooms');
const { validateUsername } = require('./lib/normalize');

const intEnv = (env, name, dflt) => {
  const n = Number(env[name]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : dflt;
};
const intEnvAllowZero = (env, name, dflt) => {
  if (env[name] === undefined || env[name] === '') return dflt;
  const n = Number(env[name]);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : dflt;
};
const boolEnv = (env, name) => ['1', 'true', 'yes'].includes(String(env[name] || '').toLowerCase());

/**
 * Listen target from env: numeric PORT -> TCP port; non-numeric PORT ->
 * unix socket path (cPanel/Passenger); unset -> local default 4000.
 * HOST defaults to 127.0.0.1 (this PC only); hosted deployments set
 * HOST=0.0.0.0 explicitly (render.yaml / Dockerfile do).
 */
function resolveListenTarget(env = process.env) {
  const raw = env.PORT === undefined || env.PORT === null ? '' : String(env.PORT).trim();
  const host = env.HOST || '127.0.0.1';
  if (!raw) return { port: 4000, host, unixSocket: null };
  if (/^\d+$/.test(raw)) {
    const port = Number(raw);
    if (port <= 65535) return { port, host, unixSocket: null };
  }
  return { port: null, host: null, unixSocket: raw };
}

/**
 * Normalize BASE_PATH: '/widget/' -> '/widget', 'widget' -> '/widget',
 * '/' or invalid -> ''. Only plain path segments are accepted.
 */
function normalizeBasePath(raw) {
  const v = String(raw || '').trim().replace(/\/+$/, '');
  if (!v) return '';
  const withSlash = v.startsWith('/') ? v : `/${v}`;
  return /^\/[A-Za-z0-9._~-]+(\/[A-Za-z0-9._~-]+)*$/.test(withSlash) ? withSlash : '';
}

/**
 * Accepted URL prefixes: the configured BASE_PATH plus '/widget' always
 * (the cPanel main-domain path deployment), so prefixed and bare routes
 * both work whether or not the proxy strips the prefix.
 */
function resolveBasePaths(env = process.env) {
  const configured = normalizeBasePath(env.BASE_PATH);
  return [...new Set([configured, '/widget'].filter(Boolean))];
}

/** Strip an accepted base-path prefix: '/widget/health' -> '/health'. */
function stripBasePath(path, basePaths) {
  for (const base of basePaths) {
    if (path === base) return '/';
    if (path.startsWith(`${base}/`)) return path.slice(base.length);
  }
  return path;
}

function parseAllowedOrigins(env) {
  return (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
}

function originAllowed(origin, extraOrigins = []) {
  if (!origin) return true; // non-browser clients send no Origin
  if (extraOrigins.includes(origin)) return true;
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

let connectorModulePromise = null;
function loadConnectorModule() {
  if (!connectorModulePromise) {
    connectorModulePromise = import('tiktok-live-connector').then((mod) => {
      const Cls = mod.TikTokLiveConnection || mod.WebcastPushConnection || mod.default;
      if (typeof Cls !== 'function') throw new Error('tiktok-live-connector: no connection class exported');
      return { Cls, RoomIdRouteConfig: mod.RoomIdRouteConfig };
    }).catch((err) => { connectorModulePromise = null; throw err; });
  }
  return connectorModulePromise;
}

function connectorVersion() {
  try { return require('tiktok-live-connector/package.json').version || null; }
  catch { return null; }
}

function defaultConnectorFactory(env) {
  // Optional Euler sign-service key (env only, never in code). The free
  // anonymous signing path is per-IP rate-limited — on shared cPanel
  // hosting that IP is shared with many tenants, so a personal key is
  // the reliable fix when signing keeps failing. SIGN_API_URL (read by
  // the connector itself at import) can point at another sign server.
  const signApiKey = env.TIKTOK_SIGN_API_KEY || env.EULER_API_KEY
    || env.SIGN_API_KEY || undefined;
  return async (username) => {
    const { Cls: TikTokLiveConnection, RoomIdRouteConfig } = await loadConnectorModule();
    // Euler room-id fallback needs a paid key; without one it only adds
    // a permission error that masks the real lookup failure.
    if (RoomIdRouteConfig) {
      RoomIdRouteConfig.skipFetchRoomIdFromEulerRoute =
        env.TIKTOK_EULER_ROOM_ID_FALLBACK !== undefined
          ? !boolEnv(env, 'TIKTOK_EULER_ROOM_ID_FALLBACK')
          : !signApiKey;
    }
    return new TikTokLiveConnection(username, {
      // Extended gift info is an extra pre-connect fetch; if it fails the
      // whole connect fails. Gift name/coins still come from the event
      // itself when TikTok supplies them, so default OFF for reliability
      // (TIKTOK_EXTENDED_GIFT_INFO=1 re-enables).
      enableExtendedGiftInfo: boolEnv(env, 'TIKTOK_EXTENDED_GIFT_INFO'),
      processInitialData: false, // avoid replaying stale events as new
      // Room-info fetch gives honest offline detection; can be disabled
      // if TikTok blocks the hosting IP for that route.
      fetchRoomInfoOnConnect: env.TIKTOK_FETCH_ROOM_INFO === undefined
        ? true : boolEnv(env, 'TIKTOK_FETCH_ROOM_INFO'),
      ...(signApiKey ? { signApiKey } : {}),
    });
  };
}

const LEGACY_AUDIENCE = '__legacy_never_joined__';

function createBridgeServer({ env = process.env, connectorFactory, logger = console } = {}) {
  const basePaths = resolveBasePaths(env);
  const extraOrigins = parseAllowedOrigins(env);
  const trustProxy = boolEnv(env, 'TRUST_PROXY');
  const startedAt = Date.now();
  const limits = {
    maxRooms: intEnv(env, 'MAX_ROOMS', 25),
    maxClientsPerRoom: intEnv(env, 'MAX_CLIENTS_PER_ROOM', 50),
    maxSocketClients: intEnv(env, 'MAX_SOCKET_CLIENTS', 500),
    maxSocketsPerIp: intEnv(env, 'MAX_SOCKETS_PER_IP', 30),
    maxRoomsPerSocket: intEnv(env, 'MAX_ROOMS_PER_SOCKET', 5),
    emptyGraceMs: intEnvAllowZero(env, 'ROOM_EMPTY_GRACE_MS', 60000),
    connectCooldownMs: intEnvAllowZero(env, 'CONNECT_COOLDOWN_MS', 3000),
  };
  const windowMs = intEnv(env, 'RATE_LIMIT_WINDOW_MS', 60000);
  const postLimiter = new RateLimiter(windowMs, intEnv(env, 'RATE_LIMIT_MAX', 60));
  const getLimiter = new RateLimiter(windowMs, intEnv(env, 'GET_RATE_LIMIT_MAX', 600));
  const socketConnectLimiter = new RateLimiter(windowMs, intEnv(env, 'SOCKET_CONNECT_RATE_LIMIT_MAX', 120));
  const joinIpLimiter = new RateLimiter(windowMs, intEnv(env, 'JOIN_RATE_LIMIT_MAX', 120));

  const clientIp = (reqLike) => {
    if (trustProxy) {
      const xff = reqLike?.headers?.['x-forwarded-for'];
      if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
    }
    return reqLike?.socket?.remoteAddress || reqLike?.connection?.remoteAddress || 'unknown';
  };

  // One Socket.IO server per accepted path (bare /socket.io/ plus each
  // base-path prefix, e.g. /widget/socket.io/) on the same HTTP server.
  // Rooms/status/events are shared: every emit goes to all of them, so a
  // client on either path receives the same stream.
  let ios = [];
  const totalSocketClients = () => ios.reduce((n, s) => n + s.engine.clientsCount, 0);
  // Emit to the room's members only. Legacy compat: while exactly one
  // room exists, sockets that never joined any room (old local client)
  // also receive it; with 2+ rooms isolation is strict.
  const emitToRoom = (room, event, payload) => {
    for (const io of ios) {
      let target = io.to(roomName(room.key));
      if (manager.rooms.size === 1) target = target.to(LEGACY_AUDIENCE);
      target.emit(event, payload);
    }
  };
  const legacyStatusPayload = (status) => ({
    status: status.legacyStatus,
    state: status.state,
    username: status.username || '',
    room: status.room || status.username || '',
    clients: status.clients ?? 0,
    isLive: status.isLive,
    ...(status.lastError ? { error: status.lastError.message, message: status.lastError.message } : {}),
    timestamp: status.timestamp,
  });

  const manager = new RoomManager({
    connectorFactory: connectorFactory || defaultConnectorFactory(env),
    logger,
    maxRooms: limits.maxRooms,
    maxClientsPerRoom: limits.maxClientsPerRoom,
    emptyGraceMs: limits.emptyGraceMs,
    connectCooldownMs: limits.connectCooldownMs,
    bridgeOpts: {
      reconnectBaseMs: intEnv(env, 'RECONNECT_BASE_MS', 2000),
      reconnectMaxMs: intEnv(env, 'RECONNECT_MAX_MS', 60000),
      maxReconnectAttempts: intEnv(env, 'RECONNECT_MAX_ATTEMPTS', 10),
      offlineRetryMs: intEnv(env, 'OFFLINE_RETRY_MS', 30000),
      signRetryMs: intEnv(env, 'SIGN_RETRY_MS', 60000),
      signMaxAttempts: intEnv(env, 'SIGN_MAX_ATTEMPTS', 3),
      heartbeatMs: intEnv(env, 'HEARTBEAT_MS', 15000),
    },
    onStatus: (room, status) => {
      emitToRoom(room, 'connection_status', status);
      emitToRoom(room, 'bridge_status', legacyStatusPayload(status));
    },
    onEvent: (room, ev) => {
      emitToRoom(room, 'stream_event', ev);
      emitToRoom(room, 'tiktok_event', ev); // legacy name; dedupe by ev.id
    },
  });

  function sendJson(req, res, code, body) {
    const origin = req.headers.origin;
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
    };
    if (origin && originAllowed(origin, extraOrigins)) {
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

  const errorResponse = (req, res, err) => {
    const code = err.code;
    if (code === 'INVALID_USERNAME' || code === 'USERNAME_REQUIRED') {
      return sendJson(req, res, 400, { ok: false, error: err.message, code });
    }
    if (code === 'ROOM_LIMIT' || code === 'CLIENT_LIMIT') {
      return sendJson(req, res, 429, { ok: false, error: err.message, code });
    }
    throw err;
  };

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      // Accept prefixed (/widget/health) and bare (/health) alike: the
      // cPanel proxy may forward either form.
      const path = stripBasePath(url.pathname.replace(/\/+$/, '') || '/', basePaths);
      const usernameParam = url.searchParams.get('username') || undefined;
      if (req.method === 'OPTIONS') {
        if (origin && !originAllowed(origin, extraOrigins)) {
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
      if (req.method === 'GET' && path !== '/health' && path !== '/'
        && !getLimiter.check(clientIp(req))) {
        return sendJson(req, res, 429, { ok: false, error: 'rate limit exceeded', code: 'RATE_LIMITED' });
      }
      if (req.method === 'GET' && (path === '/health' || path === '/')) {
        const s = manager.getStatus();
        return sendJson(req, res, 200, {
          ok: true, service: 'dzoverlay-bridge', basePaths,
          state: s.state, status: s.legacyStatus, isLive: s.isLive,
          username: s.username, rooms: manager.roomsSummary(),
          roomCount: manager.rooms.size,
          socketClients: manager.totalSocketClients,
          uptime: Math.floor((Date.now() - startedAt) / 1000),
          uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
          timestamp: Date.now(),
        });
      }
      if (req.method === 'GET' && (path === '/status' || path === '/api/connection')) {
        try { return sendJson(req, res, 200, manager.getStatus(usernameParam)); }
        catch (err) { return errorResponse(req, res, err); }
      }
      if (req.method === 'GET' && path === '/api/diagnostics') {
        try {
          return sendJson(req, res, 200, manager.getDiagnostics({
            connector: {
              package: 'tiktok-live-connector',
              version: connectorVersion(),
              official: false,
              note: 'Unofficial third-party connector; no official TikTok LIVE events API. May break when TikTok or the sign service changes.',
            },
            node: process.version,
            limits,
            cors: {
              mode: 'allowlist',
              origins: ['https://dzoverly.online', 'https://www.dzoverly.online',
                'http://localhost:*', 'http://127.0.0.1:*', ...extraOrigins],
            },
          }, usernameParam));
        } catch (err) { return errorResponse(req, res, err); }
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
        try {
          const { username, supporters } = manager.supporters(usernameParam);
          return sendJson(req, res, 200, {
            ok: true, username, period, metric, simulated: false,
            entries: supporters ? supporters.leaderboard(period, metric, limit) : [],
          });
        } catch (err) { return errorResponse(req, res, err); }
      }
      if (req.method === 'POST'
        && ['/api/connect', '/api/disconnect', '/api/reconnect'].includes(path)) {
        if (!postLimiter.check(clientIp(req))) {
          return sendJson(req, res, 429, { ok: false, error: 'rate limit exceeded', code: 'RATE_LIMITED' });
        }
        const body = await readJson(req);
        try {
          if (path === '/api/connect') {
            if (!validateUsername(body?.username)) {
              return sendJson(req, res, 400, { ok: false, error: 'invalid TikTok username', code: 'INVALID_USERNAME' });
            }
            const { status } = await manager.connectRoom(body.username, { http: true });
            return sendJson(req, res, 202, { ok: true, connection: status });
          }
          if (path === '/api/disconnect') {
            if (body?.username) {
              const { status, members } = await manager.disconnectRoom(body.username);
              evictMembers(members, body.username, status);
              return sendJson(req, res, 200, { ok: true, connection: status });
            }
            if (manager.rooms.size > 1) {
              return sendJson(req, res, 400, {
                ok: false, code: 'USERNAME_REQUIRED',
                error: 'username required when multiple rooms are active',
              });
            }
            if (manager.rooms.size === 1) {
              const only = [...manager.rooms.values()][0];
              const { status, members } = await manager.disconnectRoom(only.username);
              evictMembers(members, only.username, status);
              return sendJson(req, res, 200, { ok: true, connection: status });
            }
            return sendJson(req, res, 200, { ok: true, connection: manager.getStatus() });
          }
          const { status } = await manager.reconnectRoom(body?.username);
          return sendJson(req, res, 202, { ok: true, connection: status });
        } catch (err) { return errorResponse(req, res, err); }
      }
      return sendJson(req, res, 404, {
        ok: false, error: 'not found',
        routes: ['GET /health', 'GET /status?username=', 'GET /api/connection?username=',
          'GET /api/diagnostics?username=',
          'GET /api/supporters?username=&period=session|daily|weekly|monthly|all',
          'POST /api/connect {username}', 'POST /api/disconnect {username?}',
          'POST /api/reconnect {username?}'],
      });
    } catch (err) {
      const code = err.status || 500;
      if (code === 500) logger.error?.('[bridge] http error:', err);
      return sendJson(req, res, code, { ok: false, error: code === 500 ? 'internal error' : err.message });
    }
  });

  const socketPaths = ['/socket.io/', ...basePaths.map((b) => `${b}/socket.io/`)];
  ios = socketPaths.map((path) => new Server(server, {
    path,
    cors: {
      origin: (origin, cb) => cb(null, originAllowed(origin, extraOrigins)),
      methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 16384,
  }));
  const io = ios[0]; // bare-path server, exposed for compatibility

  const socketsPerIp = new Map();
  for (const srv of ios) srv.use((socket, next) => {
    const ip = clientIp(socket.request);
    socket.data.ip = ip;
    if (!socketConnectLimiter.check(ip)) return next(new Error('rate limit exceeded'));
    if (totalSocketClients() >= limits.maxSocketClients) return next(new Error('server full'));
    if ((socketsPerIp.get(ip) || 0) >= limits.maxSocketsPerIp) return next(new Error('too many connections from this address'));
    return next();
  });

  function evictMembers(memberIds, username, status) {
    if (!memberIds?.length) return;
    const key = validateUsername(username).toLowerCase();
    for (const id of memberIds) {
      const s = ios.map((srv) => srv.sockets.sockets.get(id)).find(Boolean);
      if (!s) continue;
      s.data.rooms?.delete(key);
      s.leave(roomName(key));
      s.emit('connection_status', status);
      s.emit('bridge_status', legacyStatusPayload(status));
    }
  }

  const onSocketConnection = (socket) => {
    const ip = socket.data.ip || 'unknown';
    socketsPerIp.set(ip, (socketsPerIp.get(ip) || 0) + 1);
    socket.data.rooms = new Map(); // key -> username
    socket.data.everJoined = false;
    socket.join(LEGACY_AUDIENCE);
    manager.setTotalSocketClients(totalSocketClients());
    const initial = manager.getStatus();
    // With 2+ rooms the aggregate must not claim another room's live
    // state for this client; it gets its room status on join.
    const initialStatus = manager.rooms.size > 1
      ? { ...manager.idleStatus(null), multiRoom: true, roomCount: manager.rooms.size }
      : initial;
    socket.emit('connection_status', initialStatus);
    socket.emit('bridge_status', legacyStatusPayload(initialStatus));

    const socketLimiter = new RateLimiter(60000, intEnv(env, 'SOCKET_RATE_LIMIT_MAX', 20));

    async function handleJoin(payload, ack, { connect }) {
      const reply = (body) => { if (typeof ack === 'function') ack(body); };
      const fail = (code, message) => {
        socket.emit('connection_status', {
          ...manager.idleStatus(validateUsername(payload?.username) || null),
          lastError: { code, message, at: Date.now() },
        });
        return reply({ ok: false, error: message, code });
      };
      if (!socketLimiter.check(socket.id) || !joinIpLimiter.check(ip)) {
        return fail('RATE_LIMITED', 'too many connect requests');
      }
      const username = validateUsername(payload?.username);
      if (!username) return fail('INVALID_USERNAME', 'invalid TikTok username');
      const key = username.toLowerCase();
      if (!socket.data.rooms.has(key) && socket.data.rooms.size >= limits.maxRoomsPerSocket) {
        return fail('ROOM_LIMIT', `too many rooms for one client (${limits.maxRoomsPerSocket})`);
      }
      try {
        const { room, status } = await manager.joinRoom(socket.id, username, { connect });
        socket.data.rooms.set(room.key, room.username);
        socket.data.everJoined = true;
        socket.leave(LEGACY_AUDIENCE);
        await socket.join(roomName(room.key));
        // Ensure the joiner itself sees the current room status even if
        // the status broadcast raced the socket.io room join.
        socket.emit('connection_status', manager.roomStatus(room));
        return reply({ ok: true, room: room.username, connection: status });
      } catch (err) {
        return fail(err.code || 'CONNECTION_ERROR', err.message);
      }
    }

    socket.on('connect_tiktok', (payload, ack) => handleJoin(payload, ack, { connect: true }));
    socket.on('join_room', (payload, ack) => handleJoin(payload, ack, { connect: payload?.connect !== false }));
    socket.on('subscribe', (payload, ack) => handleJoin(payload, ack, { connect: payload?.connect !== false }));

    async function handleLeave(payload, ack, { explicit }) {
      const reply = (body) => { if (typeof ack === 'function') ack(body); };
      try {
        const targets = [];
        if (payload?.username) {
          targets.push(validateUsername(payload.username));
        } else if (socket.data.rooms.size) {
          targets.push(...socket.data.rooms.values());
        } else if (explicit && manager.rooms.size === 1) {
          // Legacy local client: disconnect_tiktok with no room joined
          // stops the sole active connection.
          targets.push([...manager.rooms.values()][0].username);
        } else if (explicit && manager.rooms.size > 1) {
          return reply({
            ok: false, code: 'USERNAME_REQUIRED',
            error: 'username required when multiple rooms are active',
          });
        }
        let lastStatus = manager.getStatus();
        for (const username of targets.filter(Boolean)) {
          const key = username.toLowerCase();
          const wasMember = socket.data.rooms.has(key);
          if (explicit && !wasMember && socket.data.everJoined) {
            // Joined other rooms but not this one: do not tear down a
            // room this client is not part of via the socket path.
            continue;
          }
          const { status } = await manager.leaveRoom(socket.id, username, { explicit });
          socket.data.rooms.delete(key);
          socket.leave(roomName(key));
          lastStatus = status;
        }
        socket.emit('connection_status', lastStatus);
        return reply({ ok: true, connection: lastStatus });
      } catch (err) {
        return reply({ ok: false, error: err.message, code: err.code || 'CONNECTION_ERROR' });
      }
    }

    socket.on('disconnect_tiktok', (payload, ack) => handleLeave(payload, ack, { explicit: true }));
    socket.on('leave_room', (payload, ack) => handleLeave(payload, ack, { explicit: false }));

    socket.on('disconnect', () => {
      const n = (socketsPerIp.get(ip) || 1) - 1;
      if (n <= 0) socketsPerIp.delete(ip); else socketsPerIp.set(ip, n);
      const joined = [...socket.data.rooms.values()];
      socket.data.rooms.clear();
      // Transport drop: grace-period cleanup, not instant teardown, so a
      // reloading OBS source rejoins the same TikTok connection.
      for (const username of joined) {
        manager.leaveRoom(socket.id, username, { explicit: false }).catch(() => {});
      }
      setImmediate(() => manager.setTotalSocketClients(totalSocketClients()));
    });
  };
  for (const srv of ios) srv.on('connection', onSocketConnection);

  return {
    server,
    io,
    ios,
    basePaths,
    manager,
    bridge: manager, // legacy single-bridge facade (see lib/rooms.js)
    limits,
    listen(target, host) {
      const resolved = target === undefined
        ? resolveListenTarget(env)
        : typeof target === 'string' && !/^\d+$/.test(target)
          ? { port: null, host: null, unixSocket: target }
          : { port: Number(target), host: host || env.HOST || '127.0.0.1', unixSocket: null };
      return new Promise((resolve, reject) => {
        const onError = (err) => reject(err);
        server.once('error', onError);
        const done = () => {
          server.removeListener('error', onError);
          resolve(resolved.unixSocket || server.address());
        };
        if (resolved.unixSocket) {
          // Passenger: PORT is a unix socket path. Remove a stale socket
          // file from a previous run, never a regular file.
          try {
            if (fs.statSync(resolved.unixSocket).isSocket()) fs.unlinkSync(resolved.unixSocket);
          } catch { /* does not exist yet */ }
          server.listen(resolved.unixSocket, done);
        } else {
          server.listen(resolved.port, host || resolved.host, done);
        }
      });
    },
    async close() {
      await manager.close();
      // Each Socket.IO server's close() also closes the shared HTTP
      // server; closing them in sequence is safe (later closes no-op
      // once the server is down), then ensure the HTTP server is down.
      for (const srv of ios) {
        await new Promise((resolve) => { try { srv.close(() => resolve()); } catch { resolve(); } });
      }
      if (server.listening) await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

/** Create + listen + signal handling. Used by `node index.js` and app.js. */
function start(env = process.env) {
  const app = createBridgeServer({ env });
  const target = resolveListenTarget(env);
  app.listen().then((address) => {
    const where = target.unixSocket
      ? `unix socket ${target.unixSocket}`
      : `http://${target.host}:${typeof address === 'object' && address ? address.port : target.port}`;
    console.log(`[bridge] DZOverlay bridge on ${where} (GET /health, /api/connection)`);
    console.log('[bridge] TikTok via unofficial tiktok-live-connector; isLive only after room confirmation.');
  }).catch((err) => {
    console.error('[bridge] failed to listen:', err.message);
    process.exitCode = 1;
  });
  for (const sig of ['SIGINT', 'SIGTERM']) {
    process.on(sig, () => { app.close().finally(() => process.exit(0)); });
  }
  return app;
}

if (require.main === module) start();

module.exports = {
  createBridgeServer, start, originAllowed, RateLimiter, resolveListenTarget,
  normalizeBasePath, resolveBasePaths, stripBasePath,
};
