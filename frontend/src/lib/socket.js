import { io } from 'socket.io-client';
import api from './api';

// Derive Socket.IO URL from the Axios API base URL.
const getSocketUrl = () => {
  const apiBase =
    api.defaults.baseURL ||
    'https://robo-shop.api.ionode.cloud/api';

  return apiBase.replace(/\/api\/?$/, '').replace(/\/+$/, '');
};

let socket = null;

export const initiateSocketConnection = () => {
  if (socket) return socket;

  const url = getSocketUrl();

  socket = io(url, {
    // Start with HTTP long-polling so connections succeed even behind proxies that block
    // direct WebSocket upgrades, then upgrade to WebSocket automatically once connected.
    transports: ['polling', 'websocket'],
    withCredentials: false,
    reconnectionAttempts: 2,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 10000,
    timeout: 20000,
  });

  let failedAttempts = 0;

  socket.on('connect', () => {
    failedAttempts = 0;
  });

  socket.on('connect_error', (error) => {
    failedAttempts += 1;
    // Stop retrying if the server is offline or rejects the session
    if (failedAttempts >= 2) {
      socket.io.opts.reconnection = false;
      socket.disconnect();
    } else if (import.meta.env.DEV) {
      console.warn('Socket connection warning:', error.message);
    }
  });

  return socket;
};

export const getSocket = () => {
  if (!socket) {
    return initiateSocketConnection();
  }

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
