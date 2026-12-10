'use strict';
/**
 * TikTok connection state machine for the local bridge.
 * The connector is injected (connectorFactory) so tests can drive a
 * synthetic fake connector — production wiring lives in ../index.js and
 * uses the unofficial `tiktok-live-connector` package.
 *
 * States: DISCONNECTED | BRIDGE_CONNECTED | CONNECTING | TIKTOK_OFFLINE |
 *         TIKTOK_CONNECTED | RECONNECTING | CONNECTION_ERROR |
 *         AUTH_ERROR | RATE_LIMITED
 * isLive is true ONLY in TIKTOK_CONNECTED (connector connect() resolved /
 * 'connected' control event) — never inferred from a username being set.
 */
const { buildEvent, validateUsername, classifyError, viewerCountFrom } = require('./normalize');
const { Supporters } = require('./supporters');

const LEGACY_STATUS = {
  DISCONNECTED: 'idle', BRIDGE_CONNECTED: 'idle', CONNECTING: 'connecting',
  RECONNECTING: 'connecting', TIKTOK_CONNECTED: 'connected',
  TIKTOK_OFFLINE: 'offline', CONNECTION_ERROR: 'error',
  AUTH_ERROR: 'error', RATE_LIMITED: 'error',
};

class Bridge {
  constructor({
    connectorFactory,
    onStatus = () => {},
    onEvent = () => {},
    logger = console,
    reconnectBaseMs = 2000,
    reconnectMaxMs = 60000,
    maxReconnectAttempts = 10,
    offlineRetryMs = 30000,
    // Sign-server failures (e.g. Euler "open EEXIST"): surface
    // CONNECTION_ERROR immediately, retry only a few times, slowly.
    signRetryMs = 60000,
    signMaxAttempts = 3,
    heartbeatMs = 15000,
    dedupeCapacity = 5000,
    supportersByStreamer = null,
    supportersCapacity = 20,
  } = {}) {
    if (typeof connectorFactory !== 'function') throw new Error('connectorFactory required');
    this.connectorFactory = connectorFactory;
    this.onStatus = onStatus;
    this.onEvent = onEvent;
    this.logger = logger;
    this.reconnectBaseMs = reconnectBaseMs;
    this.reconnectMaxMs = reconnectMaxMs;
    this.maxReconnectAttempts = maxReconnectAttempts;
    this.offlineRetryMs = offlineRetryMs;
    this.signRetryMs = signRetryMs;
    this.signMaxAttempts = signMaxAttempts;
    this.heartbeatMs = heartbeatMs;
    this.dedupeCapacity = dedupeCapacity;

    this.state = 'DISCONNECTED';
    this.username = null;
    this.lastUsername = null;
    this.connectedAt = null;
    this.lastConnectedAt = null;
    this.lastEventAt = null;
    this.lastEventType = null;
    this.eventsReceived = 0;
    this.eventsProcessed = 0;
    this.duplicatesDropped = 0;
    this.errors = 0;
    this.lastError = null; // { code, message, at }
    this.errorLog = [];
    this.reconnectAttempts = 0;
    this.totalReconnects = 0;
    this.nextReconnectAt = null;
    this.viewers = null;
    this.totalLikes = null;
    this.socketClients = 0;
    this.startedAt = Date.now();
    this.lastHeartbeatAt = null;

    this.connection = null;
    this.generation = 0; // kills races between connect/disconnect/account change
    this.retryTimer = null;
    this.seenEventIds = new Set();
    // username -> Supporters (historical, process-life). The room manager
    // shares one map across rooms/recreations; standalone use gets its own.
    this.supportersByStreamer = supportersByStreamer || new Map();
    this.supportersCapacity = supportersCapacity;
    this.heartbeatTimer = null;
    if (heartbeatMs > 0) {
      this.heartbeatTimer = setInterval(() => {
        this.lastHeartbeatAt = Date.now();
        this.emitStatus();
      }, heartbeatMs);
      this.heartbeatTimer.unref?.();
    }
  }

  supporters() {
    const key = this.username || this.lastUsername;
    if (!key) return null;
    let s = this.supportersByStreamer.get(key);
    if (!s) {
      if (this.supportersByStreamer.size >= this.supportersCapacity) {
        this.supportersByStreamer.delete(this.supportersByStreamer.keys().next().value);
      }
      s = new Supporters();
      this.supportersByStreamer.set(key, s);
    }
    return s;
  }

  effectiveState() {
    if (this.state === 'DISCONNECTED' && this.socketClients > 0) return 'BRIDGE_CONNECTED';
    return this.state;
  }

  getStatus() {
    const state = this.effectiveState();
    const status = {
      state,
      status: state,
      legacyStatus: LEGACY_STATUS[state],
      isLive: state === 'TIKTOK_CONNECTED',
      username: this.username,
      connectedAt: this.connectedAt,
      lastEventAt: this.lastEventAt,
      lastEventType: this.lastEventType,
      eventsReceived: this.eventsReceived,
      eventsProcessed: this.eventsProcessed,
      errors: this.errors,
      reconnectAttempts: this.reconnectAttempts,
      timestamp: Date.now(),
    };
    if (this.lastError) status.lastError = this.lastError;
    if (this.nextReconnectAt) status.nextReconnectAt = this.nextReconnectAt;
    if (this.viewers !== null) status.viewers = this.viewers;
    if (this.totalLikes !== null) status.totalLikes = this.totalLikes;
    return status;
  }

  getDiagnostics(extra = {}) {
    const s = this.supporters();
    return {
      ...this.getStatus(),
      service: 'dzoverlay-local-bridge',
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      socketClients: this.socketClients,
      lastUsername: this.lastUsername,
      lastConnectedAt: this.lastConnectedAt,
      lastHeartbeatAt: this.lastHeartbeatAt,
      duplicatesDropped: this.duplicatesDropped,
      totalReconnects: this.totalReconnects,
      dedupeSize: this.seenEventIds.size,
      recentErrors: [...this.errorLog],
      supporters: s ? {
        sessionStartedAt: s.sessionStartedAt,
        session: s.leaderboard('session', 'coins', 10),
        daily: s.leaderboard('daily', 'coins', 10),
        weekly: s.leaderboard('weekly', 'coins', 10),
        monthly: s.leaderboard('monthly', 'coins', 10),
        allTime: s.leaderboard('all', 'coins', 10),
      } : null,
      ...extra,
    };
  }

  emitStatus() { try { this.onStatus(this.getStatus()); } catch { /* listener */ } }

  setState(state) { this.state = state; this.emitStatus(); }

  recordError(code, message, detail) {
    // The connector emits an 'error' event AND rejects connect() with
    // the same failure; recording both tripled the user's error log.
    const now = Date.now();
    const prev = this.errorLog[this.errorLog.length - 1];
    if (prev && prev.code === code && prev.detail === detail && now - prev.at < 5000) {
      this.lastError = prev;
      return prev;
    }
    this.errors++;
    this.lastError = { code, message, ...(detail ? { detail } : {}), at: now };
    this.errorLog.push(this.lastError);
    if (this.errorLog.length > 20) this.errorLog.splice(0, this.errorLog.length - 20);
  }

  backoffMs(attempt, floorMs = 0) {
    const exp = this.reconnectBaseMs * 2 ** Math.min(attempt, 10);
    const capped = Math.min(this.reconnectMaxMs, Math.max(floorMs, exp));
    return Math.round(capped * (0.8 + Math.random() * 0.4)); // ±20% jitter
  }

  scheduleRetry(gen, delayMs) {
    this.cancelRetry();
    this.nextReconnectAt = Date.now() + delayMs;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.nextReconnectAt = null;
      if (gen !== this.generation || !this.username) return;
      this.attempt(gen).catch(() => {});
    }, delayMs);
    this.retryTimer.unref?.();
  }

  cancelRetry() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.nextReconnectAt = null;
  }

  async dropConnection() {
    const conn = this.connection;
    this.connection = null;
    if (conn) {
      try { conn.removeAllListeners?.(); } catch { /* noop */ }
      try { await conn.disconnect(); } catch { /* already gone */ }
    }
  }

  /**
   * Start (or keep) a connection. Same account already connecting/connected/
   * reconnecting is a no-op — never a duplicate TikTok connection.
   * Throws { code:'INVALID_USERNAME' } for a bad username.
   */
  async connect(rawUsername) {
    const username = validateUsername(rawUsername);
    if (!username) {
      const e = new Error('invalid TikTok username');
      e.code = 'INVALID_USERNAME';
      throw e;
    }
    // Already running (incl. offline polling / rate-limit backoff): a
    // repeated connect for the same account must never spawn a second
    // TikTok connection or reset the backoff. reconnect() forces fresh.
    if (username === this.username
      && (['CONNECTING', 'TIKTOK_CONNECTED', 'RECONNECTING', 'TIKTOK_OFFLINE', 'RATE_LIMITED'].includes(this.state)
        // A bounded sign-server retry is already scheduled: a rejoin must
        // not reset the attempt counter and hammer the sign service.
        || (this.state === 'CONNECTION_ERROR' && this.nextReconnectAt))) {
      this.emitStatus();
      return this.getStatus();
    }
    const gen = ++this.generation;
    this.cancelRetry();
    await this.dropConnection();
    if (gen !== this.generation) return this.getStatus(); // superseded
    const accountChanged = username !== this.lastUsername;
    this.username = username;
    this.lastUsername = username;
    this.connectedAt = null;
    this.viewers = null;
    this.totalLikes = null;
    this.reconnectAttempts = 0;
    this.eventsReceived = 0;
    this.eventsProcessed = 0;
    this.duplicatesDropped = 0;
    this.seenEventIds.clear();
    // Fresh session supporters for a fresh manual connect; historical
    // buckets for this streamer are kept (per-streamer map).
    this.supporters()?.resetSession();
    if (accountChanged) this.logger.log?.(`[bridge] account -> @${username}`);
    this.setState('CONNECTING');
    this.attempt(gen).catch(() => {});
    return this.getStatus();
  }

  async reconnect(rawUsername) {
    const username = validateUsername(rawUsername ?? this.username ?? this.lastUsername ?? '');
    if (!username) {
      const e = new Error('no username to reconnect to');
      e.code = 'INVALID_USERNAME';
      throw e;
    }
    // Force a fresh attempt even if currently connected to the same account.
    const gen = ++this.generation;
    this.cancelRetry();
    await this.dropConnection();
    if (gen !== this.generation) return this.getStatus();
    this.username = username;
    this.lastUsername = username;
    this.connectedAt = null;
    this.viewers = null;
    this.reconnectAttempts = 0;
    this.setState('CONNECTING');
    this.attempt(gen).catch(() => {});
    return this.getStatus();
  }

  async disconnect() {
    ++this.generation;
    this.cancelRetry();
    await this.dropConnection();
    this.username = null;
    this.connectedAt = null;
    this.viewers = null;
    this.totalLikes = null;
    this.reconnectAttempts = 0;
    this.setState('DISCONNECTED');
    return this.getStatus();
  }

  async attempt(gen) {
    const username = this.username;
    if (!username || gen !== this.generation) return;
    if (this.reconnectAttempts > 0 && this.state !== 'TIKTOK_OFFLINE'
      && this.state !== 'RATE_LIMITED') {
      this.setState('RECONNECTING');
    }
    let conn = null;
    try {
      conn = await this.connectorFactory(username);
      if (gen !== this.generation) {
        try { await conn.disconnect(); } catch { /* noop */ }
        return;
      }
      this.connection = conn;
      this.wire(conn, gen, username);
      await conn.connect();
      if (gen !== this.generation || this.connection !== conn) return;
      this.markConnected(username);
    } catch (err) {
      if (gen !== this.generation) return;
      if (conn && this.connection === conn) this.connection = null;
      try { conn?.removeAllListeners?.(); } catch { /* noop */ }
      this.handleConnectFailure(err, gen, username);
    }
  }

  markConnected(username) {
    if (this.state === 'TIKTOK_CONNECTED') return;
    this.connectedAt = Date.now();
    this.lastConnectedAt = this.connectedAt;
    this.reconnectAttempts = 0;
    this.cancelRetry();
    this.setState('TIKTOK_CONNECTED');
    this.logger.log?.(`[bridge] connected to TikTok LIVE @${username}`);
  }

  handleConnectFailure(err, gen, username) {
    const { code, message, detail } = classifyError(err);
    this.recordError(code, message, detail);
    this.connectedAt = null;
    this.viewers = null;
    if (code === 'OFFLINE') {
      this.reconnectAttempts++;
      this.setState('TIKTOK_OFFLINE');
      this.logger.log?.(`[bridge] @${username} is offline; retrying in background`);
      // Poll for the streamer going live (bounded interval, until disconnect
      // or account change). Offline is not an error storm: long floor.
      this.scheduleRetry(gen, this.backoffMs(this.reconnectAttempts, this.offlineRetryMs));
      this.emitStatus();
      return;
    }
    if (code === 'SIGN_SERVER_ERROR') {
      // Not a local file problem and not "connecting forever": show the
      // error now, retry slowly a bounded number of times.
      this.reconnectAttempts++;
      this.setState('CONNECTION_ERROR');
      this.logger.error?.(`[bridge] @${username} sign server error: ${detail}`);
      if (this.reconnectAttempts <= this.signMaxAttempts) {
        this.scheduleRetry(gen, this.backoffMs(this.reconnectAttempts, this.signRetryMs));
        this.emitStatus();
      }
      return;
    }
    if (code === 'AUTH') {
      this.setState('AUTH_ERROR');
      this.logger.error?.(`[bridge] @${username} auth/sign error: ${message}`);
      return;
    }
    if (code === 'INVALID_USERNAME') {
      this.setState('CONNECTION_ERROR');
      this.logger.error?.(`[bridge] @${username} invalid/not found: ${message}`);
      return;
    }
    if (code === 'RATE_LIMITED') {
      this.reconnectAttempts++;
      this.setState('RATE_LIMITED');
      this.logger.error?.(`[bridge] @${username} rate limited: ${message}`);
      if (this.reconnectAttempts <= this.maxReconnectAttempts) {
        this.scheduleRetry(gen, this.backoffMs(this.reconnectAttempts, this.reconnectBaseMs * 4));
        this.emitStatus();
      }
      return;
    }
    // Generic connection error: backoff-retry up to the cap.
    this.reconnectAttempts++;
    if (this.reconnectAttempts <= this.maxReconnectAttempts) {
      this.totalReconnects++;
      this.setState('RECONNECTING');
      this.scheduleRetry(gen, this.backoffMs(this.reconnectAttempts));
      this.emitStatus();
    } else {
      this.setState('CONNECTION_ERROR');
      this.logger.error?.(`[bridge] @${username} connect failed after retries: ${message}`);
    }
  }

  handleDrop(gen, username, reason) {
    if (gen !== this.generation) return;
    this.connection = null;
    this.connectedAt = null;
    this.viewers = null;
    if (reason === 'streamEnd') {
      this.recordError('OFFLINE', 'Stream ended');
      this.reconnectAttempts++;
      this.setState('TIKTOK_OFFLINE');
      this.scheduleRetry(gen, this.backoffMs(this.reconnectAttempts, this.offlineRetryMs));
      this.emitStatus();
      return;
    }
    // Unexpected disconnect while live -> reconnect with backoff.
    this.recordError('CONNECTION_ERROR', 'Disconnected from TikTok room');
    this.reconnectAttempts++;
    if (this.reconnectAttempts <= this.maxReconnectAttempts) {
      this.totalReconnects++;
      this.setState('RECONNECTING');
      this.scheduleRetry(gen, this.backoffMs(this.reconnectAttempts));
      this.emitStatus();
    } else {
      this.setState('CONNECTION_ERROR');
    }
    this.logger.log?.(`[bridge] @${username} dropped (${reason})`);
  }

  forward(rawType, data) {
    this.eventsReceived++;
    const ev = buildEvent(rawType, data);
    if (this.seenEventIds.has(ev.id)) {
      this.duplicatesDropped++;
      return;
    }
    this.seenEventIds.add(ev.id);
    if (this.seenEventIds.size > this.dedupeCapacity) {
      let n = Math.floor(this.dedupeCapacity / 2);
      for (const id of this.seenEventIds) { if (n-- <= 0) break; this.seenEventIds.delete(id); }
    }
    this.eventsProcessed++;
    this.lastEventAt = ev.timestamp;
    this.lastEventType = ev.type;
    if (ev.viewerCount !== undefined) this.viewers = ev.viewerCount;
    if (ev.totalLikeCount !== undefined) this.totalLikes = ev.totalLikeCount;
    this.supporters()?.addEvent(ev);
    try { this.onEvent(ev); } catch { /* listener */ }
  }

  wire(conn, gen, username) {
    const current = () => gen === this.generation && this.connection === conn;
    const on = (name, fn) => { try { conn.on(name, fn); } catch { /* older connector */ } };
    for (const t of ['follow', 'like', 'gift', 'envelope', 'member', 'share', 'chat']) {
      on(t, (d) => { if (current()) this.forward(t, d); });
    }
    on('roomUser', (d) => {
      if (!current()) return;
      const vc = viewerCountFrom(d);
      if (vc !== undefined && vc !== this.viewers) {
        this.viewers = vc;
        this.emitStatus();
      }
    });
    on('connected', () => { if (current()) this.markConnected(username); });
    on('streamEnd', () => { if (current()) this.handleDrop(gen, username, 'streamEnd'); });
    on('disconnected', () => {
      if (!current()) return;
      // Only a drop from a confirmed live connection triggers reconnect;
      // a disconnect during CONNECTING is handled by connect() rejection.
      if (this.state === 'TIKTOK_CONNECTED') this.handleDrop(gen, username, 'disconnected');
    });
    on('error', (err) => {
      if (!current()) return;
      const { code, message, detail } = classifyError(err);
      this.recordError(code, message, detail);
      this.logger.error?.(`[bridge] @${username} connector error (${code}): ${detail}`);
      this.emitStatus();
    });
  }

  setSocketClients(n) {
    const before = this.effectiveState();
    this.socketClients = n;
    if (this.effectiveState() !== before) this.emitStatus();
  }

  close() {
    ++this.generation;
    this.cancelRetry();
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    return this.dropConnection();
  }
}

module.exports = { Bridge, LEGACY_STATUS };
