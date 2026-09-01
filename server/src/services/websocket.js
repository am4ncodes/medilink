// WebSocket server for real-time notifications and updates
import { WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db.js';

const clientMap = new Map(); // userId -> Set<WebSocket>

export function initWebSocketServer(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token) {
      ws.close(4001, 'Authentication required');
      return;
    }

    try {
      const payload = jwt.verify(token, config.jwtSecret);
      const userId = payload.sub;

      if (!clientMap.has(userId)) {
        clientMap.set(userId, new Set());
      }
      clientMap.get(userId).add(ws);

      ws.userId = userId;
      ws.isAlive = true;

      ws.on('pong', () => { ws.isAlive = true; });

      ws.on('message', (data) => {
        try {
          const msg = JSON.parse(data);
          handleMessage(ws, userId, msg);
        } catch (e) {
          ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
        }
      });

      ws.on('close', () => {
        const clients = clientMap.get(userId);
        if (clients) {
          clients.delete(ws);
          if (clients.size === 0) clientMap.delete(userId);
        }
      });

      ws.on('error', (err) => {
        console.error('[WS] Error:', err.message);
      });

      // Send welcome message
      ws.send(JSON.stringify({ type: 'connected', userId, timestamp: new Date().toISOString() }));

    } catch (err) {
      ws.close(4001, 'Invalid token');
    }
  });

  // Heartbeat to detect dead connections
  const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (!ws.isAlive) {
        const clients = clientMap.get(ws.userId);
        if (clients) {
          clients.delete(ws);
          if (clients.size === 0) clientMap.delete(ws.userId);
        }
        return ws.terminate();
      }
      ws.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('close', () => clearInterval(interval));

  return wss;
}

function handleMessage(ws, userId, msg) {
  switch (msg.type) {
    case 'ping':
      ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
      break;
    case 'subscribe':
      // Subscribe to specific channels (e.g., 'appointments', 'screenings', 'chat')
      if (msg.channels && Array.isArray(msg.channels)) {
        ws.subscriptions = msg.channels;
        ws.send(JSON.stringify({ type: 'subscribed', channels: msg.channels }));
      }
      break;
    case 'unsubscribe':
      if (msg.channels && Array.isArray(msg.channels)) {
        ws.subscriptions = ws.subscriptions?.filter(c => !msg.channels.includes(c)) || [];
        ws.send(JSON.stringify({ type: 'unsubscribed', channels: msg.channels }));
      }
      break;
    default:
      ws.send(JSON.stringify({ type: 'error', message: `Unknown message type: ${msg.type}` }));
  }
}

export function sendToUser(userId, message) {
  const clients = clientMap.get(userId);
  if (!clients) return 0;

  const payload = JSON.stringify(message);
  let sent = 0;
  clients.forEach((ws) => {
    if (ws.readyState === 1) { // OPEN
      ws.send(payload);
      sent++;
    }
  });
  return sent;
}

export function broadcast(message, filter) {
  let sent = 0;
  clientMap.forEach((clients, userId) => {
    if (filter && !filter(userId)) return;
    clients.forEach((ws) => {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify(message));
        sent++;
      }
    });
  });
  return sent;
}

export function sendToChannel(channel, message) {
  let sent = 0;
  clientMap.forEach((clients, userId) => {
    clients.forEach((ws) => {
      if (ws.readyState === 1 && ws.subscriptions?.includes(channel)) {
        ws.send(JSON.stringify(message));
        sent++;
      }
    });
  });
  return sent;
}

export function getConnectedUsers() {
  return Array.from(clientMap.keys());
}

export function getConnectionCount() {
  let count = 0;
  clientMap.forEach((clients) => { count += clients.size; });
  return count;
}