'use strict';

const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json());

const PORT = process.env.WHATSAPP_SERVICE_PORT || 3001;
const SESSIONS_DIR = path.join(__dirname, 'sessions');
const API_SERVER_URL = process.env.API_SERVER_URL || 'http://localhost:8080';

if (!fs.existsSync(SESSIONS_DIR)) {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

// Map: sessionId => { client, qrCode, status, phone }
const sessions = new Map();

const PUPPETEER_ARGS = [
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',
  '--disable-accelerated-2d-canvas',
  '--no-first-run',
  '--no-zygote',
  '--disable-gpu',
  '--disable-software-rasterizer',
  '--disable-extensions',
  '--single-process',
];

function findChromium() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    process.env.CHROMIUM_PATH,
    '/nix/store/qa9cnw4v5xkxyip6mb9kxqfq1z4x2dx1-chromium-138.0.7204.100/bin/chromium-browser',
  ].filter(Boolean);
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch {}
  }
  // Try to find from PATH
  try {
    const { execSync } = require('child_process');
    const which = execSync('which chromium-browser 2>/dev/null || which chromium 2>/dev/null || which google-chrome 2>/dev/null', { encoding: 'utf8' }).trim();
    const line = which.split('\n').find(l => fs.existsSync(l.trim()));
    if (line) return line.trim();
  } catch {}
  return undefined;
}

function getPuppeteerConfig() {
  const executablePath = findChromium();
  console.log('Using Chromium at:', executablePath || '(puppeteer default)');
  return {
    headless: true,
    args: PUPPETEER_ARGS,
    ...(executablePath ? { executablePath } : {}),
  };
}

function clearChromeLocks(sessionId) {
  // Remove stale Chrome lock files so Chromium can start cleanly after restart
  const sessionDir = path.join(SESSIONS_DIR, `session-${sessionId}`);
  const lockFiles = ['SingletonLock', 'SingletonCookie', 'SingletonSocket'];
  for (const lockFile of lockFiles) {
    const lockPath = path.join(sessionDir, lockFile);
    try {
      if (fs.existsSync(lockPath)) {
        fs.unlinkSync(lockPath);
        console.log(`[${sessionId}] Removed stale lock: ${lockFile}`);
      }
    } catch {}
  }
}

function createSession(sessionId) {
  if (sessions.has(sessionId)) {
    const existing = sessions.get(sessionId);
    if (existing.status === 'connected') return existing;
    // Destroy existing if not connected
    try { existing.client.destroy(); } catch {}
  }

  // Clear any stale Chrome locks before initializing
  clearChromeLocks(sessionId);

  const client = new Client({
    authStrategy: new LocalAuth({
      clientId: sessionId,
      dataPath: SESSIONS_DIR,
    }),
    puppeteer: getPuppeteerConfig(),
    webVersionCache: {
      type: 'remote',
      remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
    },
  });

  const sessionData = {
    client,
    qrCode: null,
    status: 'initializing',
    phone: null,
  };
  sessions.set(sessionId, sessionData);

  client.on('qr', async (qr) => {
    console.log(`[${sessionId}] QR received`);
    try {
      const qrDataUrl = await qrcode.toDataURL(qr, { type: 'image/png', scale: 8 });
      sessionData.qrCode = qrDataUrl;
      sessionData.status = 'waiting_qr';
    } catch (err) {
      console.error(`[${sessionId}] QR encode error:`, err.message);
    }
  });

  client.on('ready', () => {
    console.log(`[${sessionId}] Client is ready!`);
    sessionData.status = 'connected';
    sessionData.qrCode = null;
    const info = client.info;
    if (info && info.wid) {
      sessionData.phone = info.wid.user;
    }
  });

  client.on('authenticated', () => {
    console.log(`[${sessionId}] Authenticated`);
    sessionData.status = 'authenticated';
  });

  client.on('auth_failure', (msg) => {
    console.error(`[${sessionId}] Auth failure:`, msg);
    sessionData.status = 'error';
    sessionData.qrCode = null;
  });

  client.on('disconnected', (reason) => {
    console.log(`[${sessionId}] Disconnected:`, reason);
    sessionData.status = 'disconnected';
    sessionData.qrCode = null;
    sessionData.phone = null;
    sessions.delete(sessionId);
  });

  client.on('message', async (msg) => {
    // Ignore WhatsApp status broadcasts and group chats
    if (msg.from === 'status@broadcast' || msg.from.endsWith('@g.us')) return;

    const body = msg.body || '';
    console.log(`[${sessionId}] Incoming message from ${msg.from}: ${body}`);

    try {
      const res = await fetch(`${API_SERVER_URL}/api/chat/incoming`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          from: msg.from,
          message: body,
          timestamp: msg.timestamp ? new Date(msg.timestamp * 1000).toISOString() : new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        console.error(`[${sessionId}] Failed to forward message: ${res.status} ${text}`);
      }
    } catch (err) {
      console.error(`[${sessionId}] Error forwarding message:`, err.message);
    }
  });

  client.initialize().catch((err) => {
    console.error(`[${sessionId}] Initialize error:`, err.message);
    sessionData.status = 'error';
  });

  return sessionData;
}

// ─── Routes ────────────────────────────────────────────────────────────────

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', sessions: sessions.size });
});

// Start / get QR for a session
app.get('/qr/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  let session = sessions.get(sessionId);

  if (!session) {
    session = createSession(sessionId);
  }

  // Poll up to 30 seconds for QR if still initializing
  if (session.status === 'initializing') {
    for (let i = 0; i < 15; i++) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      if (session.status !== 'initializing') break;
    }
  }

  if (session.status === 'connected') {
    return res.json({ status: 'connected', qr_code: null, phone: session.phone });
  }

  if (session.qrCode) {
    return res.json({ status: 'waiting_qr', qr_code: session.qrCode, phone: null });
  }

  res.json({ status: session.status, qr_code: null, phone: null });
});

// Get status
app.get('/status/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  if (!session) {
    return res.json({ status: 'disconnected', phone: null });
  }
  res.json({ status: session.status, phone: session.phone });
});

// Send a message
app.post('/send-message', async (req, res) => {
  const { sessionId, phone, message } = req.body;
  if (!sessionId || !phone || !message) {
    return res.status(400).json({ error: 'sessionId, phone, and message are required' });
  }
  const session = sessions.get(sessionId);
  if (!session || session.status !== 'connected') {
    return res.status(400).json({ error: 'Session not connected' });
  }
  try {
    const chatId = phone.includes('@') ? phone : `${phone}@c.us`;
    await session.client.sendMessage(chatId, message);
    res.json({ success: true });
  } catch (err) {
    console.error(`[${sessionId}] Send error:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

// Send media message
app.post('/send-media', async (req, res) => {
  const { sessionId, phone, mediaUrl, caption } = req.body;
  if (!sessionId || !phone || !mediaUrl) {
    return res.status(400).json({ error: 'sessionId, phone, and mediaUrl are required' });
  }
  const session = sessions.get(sessionId);
  if (!session || session.status !== 'connected') {
    return res.status(400).json({ error: 'Session not connected' });
  }
  try {
    const { MessageMedia } = require('whatsapp-web.js');
    const media = await MessageMedia.fromUrl(mediaUrl);
    const chatId = phone.includes('@') ? phone : `${phone}@c.us`;
    await session.client.sendMessage(chatId, media, { caption: caption || '' });
    res.json({ success: true });
  } catch (err) {
    console.error(`[${sessionId}] Send media error:`, err.message);
    res.status(500).json({ error: err.message });
  }
});

// Disconnect a session
app.post('/disconnect/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const session = sessions.get(sessionId);
  if (!session) {
    return res.json({ success: true, message: 'Session not found (already disconnected)' });
  }
  try {
    await session.client.logout();
  } catch {}
  try {
    await session.client.destroy();
  } catch {}
  sessions.delete(sessionId);
  res.json({ success: true, message: 'Disconnected' });
});

// List active sessions
app.get('/sessions', (req, res) => {
  const list = [];
  for (const [id, data] of sessions.entries()) {
    list.push({ sessionId: id, status: data.status, phone: data.phone });
  }
  res.json(list);
});

// ─── Auto-restore saved sessions on startup ──────────────────────────────────

function autoRestoreSessions() {
  if (!fs.existsSync(SESSIONS_DIR)) return;

  const entries = fs.readdirSync(SESSIONS_DIR);

  const sessionIds = entries
    .filter(e => e.startsWith('session-'))
    .map(e => e.replace(/^session-/, ''));

  console.log(`Found ${sessionIds.length} saved sessions`);

  for (const sid of sessionIds) {
    // ❌ Skip if already running
    if (sessions.has(sid)) continue;

    console.log(`Restoring session safely: ${sid}`);

    setTimeout(() => {
      try {
        createSession(sid);
      } catch (err) {
        console.error(`Restore failed for ${sid}:`, err.message);
      }
    }, 3000); // delay prevents crash
  }
}
// ─── Start ──────────────────────────────────────────────────────────────────

app.listen(PORT, '0.0.0.0', () => {
  console.log(`WhatsApp service running on port ${PORT}`);
  console.log(`Sessions directory: ${SESSIONS_DIR}`);
  autoRestoreSessions();
});

process.on('SIGTERM', async () => {
  console.log('Shutting down...');
  for (const [id, session] of sessions.entries()) {
    try { await session.client.destroy(); } catch {}
  }
  process.exit(0);
});
