// WebSocket client for real-time notifications
import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { getTokens } from '../api.js';

const WS_URL = (() => {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/api/ws`;
})();

const Ctx = createContext(null);

export function WSProvider({ children }) {
  const [connected, setConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);
  const reconnectAttempts = useRef(0);

  const connect = useCallback(() => {
    const tokens = getTokens();
    if (!tokens?.accessToken) return;

    try {
      const ws = new WebSocket(`${WS_URL}?token=${tokens.accessToken}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        reconnectAttempts.current = 0;
        console.log('[WS] Connected');
        // Subscribe to default channels
        ws.send(JSON.stringify({ type: 'subscribe', channels: ['notifications', 'appointments', 'screenings', 'chat'] }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          setLastMessage(msg);
          handleMessage(msg);
        } catch (e) {
          console.error('[WS] Failed to parse message:', e);
        }
      };

      ws.onclose = (event) => {
        setConnected(false);
        console.log('[WS] Disconnected:', event.code, event.reason);
        scheduleReconnect();
      };

      ws.onerror = (err) => {
        console.error('[WS] Error:', err);
      };
    } catch (e) {
      console.error('[WS] Connection failed:', e);
      scheduleReconnect();
    }
  }, []);

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    const delay = Math.min(30000, 1000 * Math.pow(2, reconnectAttempts.current));
    reconnectAttempts.current++;
    reconnectTimer.current = setTimeout(connect, delay);
  }, [connect]);

  const send = useCallback((message) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    }
  }, []);

  const subscribe = useCallback((channels) => {
    send({ type: 'subscribe', channels: Array.isArray(channels) ? channels : [channels] });
  }, [send]);

  const unsubscribe = useCallback((channels) => {
    send({ type: 'unsubscribe', channels: Array.isArray(channels) ? channels : [channels] });
  }, [send]);

  const handleMessage = (msg) => {
    switch (msg.type) {
      case 'connected':
        console.log('[WS] Session established:', msg.userId);
        break;
      case 'notification':
        // Emit custom event for global notification handling
        window.dispatchEvent(new CustomEvent('ws-notification', { detail: msg.payload }));
        break;
      case 'appointment_update':
        window.dispatchEvent(new CustomEvent('ws-appointment-update', { detail: msg.payload }));
        break;
      case 'screening_update':
        window.dispatchEvent(new CustomEvent('ws-screening-update', { detail: msg.payload }));
        break;
      case 'chat_message':
        window.dispatchEvent(new CustomEvent('ws-chat-message', { detail: msg.payload }));
        break;
      case 'pong':
        // Heartbeat response
        break;
      default:
        console.log('[WS] Unhandled message type:', msg.type);
    }
  };

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [connect]);

  return (
    <Ctx.Provider value={{ connected, lastMessage, send, subscribe, unsubscribe }}>
      {children}
    </Ctx.Provider>
  );
}

export function useWS() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useWS must be used within WSProvider');
  return ctx;
}