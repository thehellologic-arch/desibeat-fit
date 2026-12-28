const express = require('express');
const path = require('path');
const QRCode = require('qrcode');

const app = express();
app.use(express.json({ limit: '64kb' }));

const PUBLIC_DIR = path.join(__dirname, 'docs');
app.use(express.static(PUBLIC_DIR));

// In-memory TV-to-Phone pairing rooms (ephemeral session state)
const rooms = new Map();
const ROOM_TTL_MS = 3 * 60 * 60 * 1000;

function generateRoomCode() {
  for (let attempt = 0; attempt < 25; attempt++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(10000 + Math.random() * 89999));
}

function getOrTouchRoom(code) {
  const room = rooms.get(String(code).trim());
  if (!room) return null;
  room.lastActive = Date.now();
  return room;
}

function broadcastEvent(room, eventName, payload, targetRole = 'all') {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of room.clients) {
    if (targetRole === 'all' || client.role === targetRole) {
      try {
        client.res.write(data);
      } catch (_) {
        room.clients.delete(client);
      }
    }
  }
}

// Cleanup stale rooms periodically
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.lastActive > ROOM_TTL_MS && room.clients.size === 0) {
      rooms.delete(code);
    }
  }
}, 15 * 60 * 1000).unref();

app.get('/health', (_req, res) => {
  res.json({ ok: true, activeRooms: rooms.size });
});

// Generate spec-compliant QR SVG for TV pairing URL
app.get('/api/qr', async (req, res) => {
  const text = String(req.query.text || '').slice(0, 512);
  if (!text) {
    return res.status(400).json({ error: 'Missing text parameter' });
  }
  try {
    const svg = await QRCode.toString(text, {
      type: 'svg',
      margin: 1,
      width: 220,
      color: {
        dark: '#181C24',
        light: '#FFFFFF'
      }
    });
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(svg);
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate QR code' });
  }
});

// Create a new TV pairing room
app.post('/api/rooms', (_req, res) => {
  const code = generateRoomCode();
  const room = {
    code,
    createdAt: Date.now(),
    lastActive: Date.now(),
    clients: new Set(),
    state: {
      isPlaying: false,
      trackId: 'kajal-vibe',
      moveIndex: 0,
      moveName: 'Desi March Warmup',
      moveHindi: 'देसी मार्च वार्मअप',
      timeLeft: 30,
      stepDuration: 30,
      bpm: 128,
      viewMode: 'dual',
      audioSource: 'synth',
      voiceMode: 'hi'
    }
  };
  rooms.set(code, room);
  res.json({ code, state: room.state });
});

// Check room status
app.get('/api/rooms/:code', (req, res) => {
  const room = getOrTouchRoom(req.params.code);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  const tvConnected = [...room.clients].some((c) => c.role === 'tv');
  const remoteCount = [...room.clients].filter((c) => c.role === 'remote').length;
  res.json({
    code: room.code,
    tvConnected,
    remoteCount,
    state: room.state
  });
});

// SSE event stream for TV and Remote clients
app.get('/api/rooms/:code/events', (req, res) => {
  const room = getOrTouchRoom(req.params.code);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }

  const role = req.query.role === 'remote' ? 'remote' : 'tv';

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const client = { role, res };
  room.clients.add(client);

  // Send immediate snapshot
  res.write(`event: connected\ndata: ${JSON.stringify({ code: room.code, role, state: room.state })}\n\n`);

  const notifyPresence = () => {
    const tvConnected = [...room.clients].some((c) => c.role === 'tv');
    const remoteCount = [...room.clients].filter((c) => c.role === 'remote').length;
    broadcastEvent(room, 'presence', { tvConnected, remoteCount });
  };
  notifyPresence();

  const heartbeat = setInterval(() => {
    try {
      res.write(': keepalive\n\n');
    } catch (_) {
      clearInterval(heartbeat);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    room.clients.delete(client);
    notifyPresence();
  });
});

// Phone remote sends a control command to TV
app.post('/api/rooms/:code/command', (req, res) => {
  const room = getOrTouchRoom(req.params.code);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }

  const { type, value } = req.body || {};
  if (!type || typeof type !== 'string') {
    return res.status(400).json({ error: 'Missing command type' });
  }

  const command = {
    type: type.slice(0, 40),
    value: value !== undefined ? value : null,
    ts: Date.now()
  };

  broadcastEvent(room, 'command', command, 'tv');
  res.json({ ok: true });
});

// TV publishes updated workout state to connected remotes
app.post('/api/rooms/:code/state', (req, res) => {
  const room = getOrTouchRoom(req.params.code);
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }

  const patch = req.body && typeof req.body === 'object' ? req.body : {};
  room.state = {
    ...room.state,
    ...patch
  };

  broadcastEvent(room, 'state', room.state, 'remote');
  res.json({ ok: true });
});

// Pretty routes for TV and Phone Remote
app.get('/tv', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.get('/remote', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'remote.html'));
});

const PORT = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(PORT, host, () => {
  console.log(`DesiBeat Fit Studio running at http://localhost:${PORT}`);
});
