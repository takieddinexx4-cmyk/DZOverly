'use strict';
/**
 * Multi-room manager for the DZOverlay bridge.
 *
 * One room per TikTok username (case-insensitive key), one shared TikTok
 * connection per room no matter how many Socket.IO clients joined it.
 * Status/events are handed to the transport layer tagged with their room;
 * index.js emits them ONLY to that room's members (plus the legacy
 * never-joined audience while exactly one room exists — local compat).
 *
 * Room lifecycle:
 *  - created by join/connect (socket or HTTP);
 *  - when the last socket client leaves via transport disconnect or
 *    leave_room, teardown is deferred by `emptyGraceMs` so OBS/dashboard
 *    reloads rejoin the same TikTok connection instead of reconnecting;
 *  - explicit disconnect_tiktok by the last member, or POST
 *    /api/disconnect, tears the room down immediately;
 *  - HTTP-created rooms with no socket clients get the same grace timer
 *    from their last HTTP activity, so they cannot poll TikTok forever.
 *
 * Supporter aggregates are shared across room recreations (process life).
 * The bridge never generates simulated events: every event forwarded here
 * came from the connector and carries simulated:false. Simulated events
 * exist only in the frontend simulator and are excluded from supporters.
 */
const { Bridge } = require('./bridge');
const { validateUsername } = require('./normalize');

const roomName = (key) => `tiktok:${key}`;
const keyOf = (username) => username.toLowerCase();

function codedError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

class RoomManager {
  constructor({
    connectorFactory,
    logger = console,
    bridgeOpts = {},
    maxRooms = 25,
    maxClientsPerRoom = 50,
    emptyGraceMs = 60000,
    connectCooldownMs = 3000,
    onStatus = () => {},
    onEvent = () => {},
  } = {}) {
    if (typeof connectorFactory !== 'function') throw new Error('connectorFactory required');
    this.connectorFactory = connectorFactory;
    this.logger = logger;
    this.bridgeOpts = bridgeOpts;
    this.maxRooms = maxRooms;
    this.maxClientsPerRoom = maxClientsPerRoom;
    this.emptyGraceMs = emptyGraceMs;
    this.connectCooldownMs = connectCooldownMs;
    this.onStatus = onStatus;
    this.onEvent = onEvent;
    this.rooms = new Map(); // key -> room
    this.supportersByStreamer = new Map(); // shared across room recreations
    this.lastUsername = null;
    this.totalSocketClients = 0;
    this.startedAt = Date.now();
  }

  // ---- status shapes ----------------------------------------------------

  idleStatus(username = null, forceState = null) {
    const state = forceState
      || (this.totalSocketClients > 0 ? 'BRIDGE_CONNECTED' : 'DISCONNECTED');
    return {
      state,
      status: state,
      legacyStatus: 'idle',
      isLive: false, // never true without a confirmed TikTok room
      username,
      room: username,
      clients: 0,
      simulated: false,
      connectedAt: null,
      lastEventAt: null,
      lastEventType: null,
      eventsReceived: 0,
      eventsProcessed: 0,
      errors: 0,
      reconnectAttempts: 0,
      timestamp: Date.now(),
    };
  }

  roomStatus(room) {
    const s = room.bridge.getStatus();
    return {
      ...s,
      // Room identity is known even before the TikTok attempt starts;
      // isLive stays governed by the bridge state machine.
      username: room.username,
      room: room.username,
      clients: room.clients.size,
      simulated: false,
    };
  }

  /** Status for one username, the sole room, or an honest aggregate. */
  getStatus(rawUsername) {
    if (rawUsername !== undefined && rawUsername !== null && rawUsername !== '') {
      const username = validateUsername(rawUsername);
      if (!username) throw codedError('INVALID_USERNAME', 'invalid TikTok username');
      const room = this.rooms.get(keyOf(username));
      return room ? { ...this.roomStatus(room), exists: true }
        : { ...this.idleStatus(username, 'DISCONNECTED'), exists: false };
    }
    if (this.rooms.size === 1) {
      return { ...this.roomStatus([...this.rooms.values()][0]), exists: true };
    }
    if (this.rooms.size === 0) return { ...this.idleStatus(null), exists: false };
    const rooms = [...this.rooms.values()].map((r) => this.roomStatus(r));
    const anyLive = rooms.some((r) => r.isLive);
    const state = anyLive ? 'TIKTOK_CONNECTED'
      : rooms.some((r) => r.state === 'CONNECTING' || r.state === 'RECONNECTING') ? 'CONNECTING'
        : rooms.some((r) => r.state === 'TIKTOK_OFFLINE') ? 'TIKTOK_OFFLINE'
          : 'BRIDGE_CONNECTED';
    return {
      state,
      status: state,
      legacyStatus: anyLive ? 'connected' : 'idle',
      isLive: anyLive,
      username: null, // ambiguous across rooms; use ?username=
      room: null,
      multiRoom: true,
      rooms,
      clients: this.totalSocketClients,
      simulated: false,
      connectedAt: null,
      lastEventAt: Math.max(0, ...rooms.map((r) => r.lastEventAt || 0)) || null,
      lastEventType: null,
      eventsReceived: rooms.reduce((n, r) => n + r.eventsReceived, 0),
      eventsProcessed: rooms.reduce((n, r) => n + r.eventsProcessed, 0),
      errors: rooms.reduce((n, r) => n + r.errors, 0),
      reconnectAttempts: rooms.reduce((n, r) => n + r.reconnectAttempts, 0),
      timestamp: Date.now(),
    };
  }

  roomsSummary() {
    return [...this.rooms.values()].map((r) => {
      const s = this.roomStatus(r);
      return {
        username: r.username, state: s.state, isLive: s.isLive,
        clients: r.clients.size, connectedAt: s.connectedAt,
        lastEventAt: s.lastEventAt,
      };
    });
  }

  getDiagnostics(extra = {}, rawUsername) {
    const base = this.getStatus(rawUsername);
    const roomDiags = [...this.rooms.values()].map((r) => ({
      ...r.bridge.getDiagnostics(),
      username: r.username,
      room: r.username,
      clients: r.clients.size,
    }));
    const sole = this.rooms.size === 1 ? roomDiags[0] : null;
    return {
      ...base,
      service: 'dzoverlay-bridge',
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      socketClients: this.totalSocketClients,
      roomCount: this.rooms.size,
      maxRooms: this.maxRooms,
      maxClientsPerRoom: this.maxClientsPerRoom,
      lastUsername: this.lastUsername,
      duplicatesDropped: roomDiags.reduce((n, d) => n + (d.duplicatesDropped || 0), 0),
      totalReconnects: roomDiags.reduce((n, d) => n + (d.totalReconnects || 0), 0),
      // Legacy single-room fields (diagnostics page / older clients).
      ...(sole ? {
        lastConnectedAt: sole.lastConnectedAt,
        lastHeartbeatAt: sole.lastHeartbeatAt,
        dedupeSize: sole.dedupeSize,
        recentErrors: sole.recentErrors,
        supporters: sole.supporters,
      } : { recentErrors: [], supporters: null }),
      rooms: roomDiags,
      ...extra,
    };
  }

  supporters(rawUsername) {
    let username = rawUsername ? validateUsername(rawUsername) : '';
    if (rawUsername && !username) throw codedError('INVALID_USERNAME', 'invalid TikTok username');
    if (!username) {
      if (this.rooms.size === 1) username = [...this.rooms.values()][0].username;
      else if (this.rooms.size === 0) username = this.lastUsername || '';
      else throw codedError('USERNAME_REQUIRED', 'username query parameter required when multiple rooms are active');
    }
    if (!username) return { username: null, supporters: null };
    const room = this.rooms.get(keyOf(username));
    if (room) return { username: room.username, supporters: room.bridge.supporters() };
    for (const [k, v] of this.supportersByStreamer) {
      if (keyOf(k) === keyOf(username)) return { username: k, supporters: v };
    }
    return { username, supporters: null };
  }

  // ---- room lifecycle ---------------------------------------------------

  getOrCreateRoom(rawUsername) {
    const username = validateUsername(rawUsername);
    if (!username) throw codedError('INVALID_USERNAME', 'invalid TikTok username');
    const key = keyOf(username);
    let room = this.rooms.get(key);
    if (room) return room;
    if (this.rooms.size >= this.maxRooms) {
      throw codedError('ROOM_LIMIT', `room limit reached (${this.maxRooms}); try again later`);
    }
    room = {
      key,
      username,
      clients: new Set(),
      cleanupTimer: null,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      lastAttemptAt: 0,
      bridge: null,
    };
    room.bridge = new Bridge({
      connectorFactory: this.connectorFactory,
      logger: this.logger,
      supportersByStreamer: this.supportersByStreamer,
      supportersCapacity: Math.max(50, this.maxRooms * 4),
      ...this.bridgeOpts,
      onStatus: () => {
        // Ignore emissions from a room that has already been removed.
        if (this.rooms.get(key) === room) this.onStatus(room, this.roomStatus(room));
      },
      onEvent: (ev) => {
        if (this.rooms.get(key) !== room) return;
        // Tag the streamer room; actor fields stay exactly as supplied.
        this.onEvent(room, { ...ev, room: room.username, streamerUsername: room.username });
      },
    });
    this.rooms.set(key, room);
    this.lastUsername = username;
    return room;
  }

  cancelCleanup(room) {
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    room.cleanupTimer = null;
  }

  scheduleCleanup(room) {
    this.cancelCleanup(room);
    if (this.emptyGraceMs <= 0) {
      this.destroyRoom(room).catch(() => {});
      return;
    }
    room.cleanupTimer = setTimeout(() => {
      room.cleanupTimer = null;
      if (room.clients.size === 0) this.destroyRoom(room).catch(() => {});
    }, this.emptyGraceMs);
    room.cleanupTimer.unref?.();
  }

  async destroyRoom(room) {
    if (this.rooms.get(room.key) !== room) return;
    this.cancelCleanup(room);
    this.rooms.delete(room.key);
    room.clients.clear();
    await room.bridge.close();
    this.logger.log?.(`[bridge] room @${room.username} closed (empty)`);
  }

  /**
   * Ensure the room's single TikTok connection is running. No-op while
   * connecting/connected/reconnecting/offline-polling/rate-limited (the
   * bridge's own backoff owns retries); a fresh attempt after AUTH_ERROR /
   * CONNECTION_ERROR is subject to a per-room cooldown so repeated joins
   * cannot hammer the sign service.
   */
  async ensureConnected(room, { force = false } = {}) {
    const b = room.bridge;
    const active = b.username === room.username && ([
      'CONNECTING', 'TIKTOK_CONNECTED', 'RECONNECTING', 'TIKTOK_OFFLINE', 'RATE_LIMITED',
    ].includes(b.state)
      // Bounded sign-server retry already scheduled (state surfaced as
      // CONNECTION_ERROR): rejoins must not reset it / hammer signing.
      || (b.state === 'CONNECTION_ERROR' && b.nextReconnectAt));
    if (active && !force) {
      this.onStatus(room, this.roomStatus(room));
      return this.roomStatus(room);
    }
    const now = Date.now();
    if (!force && room.lastAttemptAt && now - room.lastAttemptAt < this.connectCooldownMs) {
      this.onStatus(room, this.roomStatus(room));
      return this.roomStatus(room);
    }
    room.lastAttemptAt = now;
    room.lastActivityAt = now;
    this.lastUsername = room.username;
    if (force && b.username === room.username) await b.reconnect(room.username);
    else await b.connect(room.username);
    return this.roomStatus(room);
  }

  /** HTTP/socket connect: create-or-reuse the room, ensure connection. */
  async connectRoom(rawUsername, { force = false, http = false } = {}) {
    const room = this.getOrCreateRoom(rawUsername);
    const status = await this.ensureConnected(room, { force });
    if (http && room.clients.size === 0) this.scheduleCleanup(room);
    return { room, status };
  }

  async reconnectRoom(rawUsername) {
    const username = validateUsername(rawUsername ?? this.lastUsername ?? '');
    if (!username) throw codedError('INVALID_USERNAME', 'no username to reconnect to');
    const room = this.getOrCreateRoom(username);
    // Force, but still bounded by the per-room cooldown unless the room
    // is idle/never attempted.
    const now = Date.now();
    if (room.lastAttemptAt && now - room.lastAttemptAt < this.connectCooldownMs
      && room.bridge.username === room.username) {
      return { room, status: this.roomStatus(room), cooledDown: true };
    }
    const status = await this.ensureConnected(room, { force: true });
    if (room.clients.size === 0) this.scheduleCleanup(room);
    return { room, status };
  }

  /** Force-disconnect a room now (REST / legacy). Returns final status. */
  async disconnectRoom(rawUsername) {
    const username = validateUsername(rawUsername);
    if (!username) throw codedError('INVALID_USERNAME', 'invalid TikTok username');
    const room = this.rooms.get(keyOf(username));
    if (!room) return { room: null, status: this.idleStatus(username, 'DISCONNECTED') };
    const members = [...room.clients];
    await room.bridge.disconnect();
    const status = {
      ...this.roomStatus(room),
      state: 'DISCONNECTED', status: 'DISCONNECTED', legacyStatus: 'idle',
      isLive: false, clients: 0,
    };
    await this.destroyRoom(room);
    return { room, status, members };
  }

  // ---- socket membership --------------------------------------------------

  async joinRoom(socketId, rawUsername, { connect = true } = {}) {
    const room = this.getOrCreateRoom(rawUsername);
    if (!room.clients.has(socketId)) {
      if (room.clients.size >= this.maxClientsPerRoom) {
        throw codedError('CLIENT_LIMIT', `room @${room.username} is full (${this.maxClientsPerRoom} clients)`);
      }
      room.clients.add(socketId);
    }
    this.cancelCleanup(room);
    room.lastActivityAt = Date.now();
    room.bridge.setSocketClients(room.clients.size);
    const status = connect
      ? await this.ensureConnected(room)
      : this.roomStatus(room);
    if (!connect) this.onStatus(room, status);
    return { room, status };
  }

  /**
   * Remove a socket from a room. explicit=true (disconnect_tiktok) tears
   * an emptied room down immediately; otherwise the grace timer applies.
   * Returns { room, status, tornDown } — status is the room status after
   * leaving (final DISCONNECTED status when torn down).
   */
  async leaveRoom(socketId, rawUsername, { explicit = false } = {}) {
    const username = validateUsername(rawUsername);
    if (!username) throw codedError('INVALID_USERNAME', 'invalid TikTok username');
    const room = this.rooms.get(keyOf(username));
    if (!room) return { room: null, status: this.idleStatus(username, 'DISCONNECTED'), tornDown: false };
    room.clients.delete(socketId);
    room.bridge.setSocketClients(room.clients.size);
    if (room.clients.size > 0) {
      const status = this.roomStatus(room);
      this.onStatus(room, status);
      return { room, status, tornDown: false };
    }
    if (explicit) {
      const { status } = await this.disconnectRoom(room.username);
      return { room, status, tornDown: true };
    }
    this.scheduleCleanup(room);
    return { room, status: this.roomStatus(room), tornDown: false };
  }

  setTotalSocketClients(n) { this.totalSocketClients = n; }

  async close() {
    const rooms = [...this.rooms.values()];
    this.rooms.clear();
    await Promise.all(rooms.map(async (room) => {
      this.cancelCleanup(room);
      room.clients.clear();
      await room.bridge.close();
    }));
  }

  // ---- legacy single-bridge facade ---------------------------------------
  // Older local tooling/tests drive app.bridge as ONE connection:
  // connect() replaces any other room, disconnect() stops everything,
  // getStatus()/username reflect the sole room. Production HTTP/socket
  // paths use the multi-room methods above, never this facade.

  get username() {
    return this.rooms.size === 1 ? [...this.rooms.values()][0].bridge.username : null;
  }

  async connect(rawUsername) {
    const username = validateUsername(rawUsername);
    if (!username) throw codedError('INVALID_USERNAME', 'invalid TikTok username');
    for (const room of [...this.rooms.values()]) {
      if (room.key !== keyOf(username)) await this.disconnectRoom(room.username);
    }
    const { status } = await this.connectRoom(username);
    return status;
  }

  async reconnect(rawUsername) {
    const { status } = await this.reconnectRoom(rawUsername);
    return status;
  }

  async disconnect(rawUsername) {
    if (rawUsername) {
      const { status } = await this.disconnectRoom(rawUsername);
      return status;
    }
    for (const room of [...this.rooms.values()]) {
      await this.disconnectRoom(room.username);
    }
    return this.getStatus();
  }

  setSocketClients(n) { this.setTotalSocketClients(n); }
}

module.exports = { RoomManager, roomName, codedError };
