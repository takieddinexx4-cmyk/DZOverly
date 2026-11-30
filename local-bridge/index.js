const http = require('http');
const { Server } = require('socket.io');
const { WebcastPushConnection } = require('tiktok-live-connector');

const PORT = process.env.PORT || 4000;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ status: 'ok', service: 'dzoverlay-local-bridge' }));
});

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

let activeConnection = null;
let activeUsername = null;

function broadcast(type, data) {
  io.emit('tiktok_event', {
    type,
    ...data,
    timestamp: Date.now(),
  });
}

io.on('connection', (socket) => {
  console.log(`[Bridge] Client connected: ${socket.id}`);

  socket.on('connect_tiktok', async ({ username }) => {
    const clean = String(username || '').replace(/^@+/, '').trim();
    if (!clean) return;

    if (activeConnection && activeUsername === clean) {
      socket.emit('bridge_status', { status: 'connected', username: clean });
      return;
    }

    if (activeConnection) {
      try {
        activeConnection.disconnect();
      } catch {}
    }

    activeUsername = clean;
    activeConnection = new WebcastPushConnection(clean, {
      processInitialData: false,
      enableExtendedGiftInfo: true,
    });

    try {
      const state = await activeConnection.connect();
      console.log(`[TikTok] Connected to @${clean} (roomId: ${state.roomId})`);
      io.emit('bridge_status', { status: 'connected', username: clean });
    } catch (err) {
      console.error(`[TikTok] Connection failed for @${clean}:`, err.message);
      io.emit('bridge_status', { status: 'error', error: err.message });
      return;
    }

    activeConnection.on('like', (d) =>
      broadcast('like', { username: d.uniqueId, nickname: d.nickname, amount: d.likeCount })
    );
    activeConnection.on('gift', (d) =>
      broadcast('gift', {
        username: d.uniqueId,
        nickname: d.nickname,
        giftName: d.giftName,
        amount: d.diamondCount * (d.repeatCount || 1),
      })
    );
    activeConnection.on('follow', (d) =>
      broadcast('follow', { username: d.uniqueId, nickname: d.nickname })
    );
    activeConnection.on('chat', (d) =>
      broadcast('chat', { username: d.uniqueId, nickname: d.nickname, message: d.comment })
    );
    activeConnection.on('share', (d) =>
      broadcast('share', { username: d.uniqueId, nickname: d.nickname })
    );
    activeConnection.on('roomUser', (d) =>
      broadcast('roomUser', { viewers: d.viewerCount })
    );
    activeConnection.on('envelope', (d) =>
      broadcast('envelope', { username: d.uniqueId, coins: d.coins })
    );
  });

  socket.on('trigger_test', (payload) => {
    io.emit('trigger_test', { ...payload, timestamp: Date.now() });
  });
});

server.listen(PORT, () => {
  console.log(`DZOverlay Local Bridge running on http://localhost:${PORT}`);
});
