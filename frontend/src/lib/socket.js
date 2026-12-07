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
    // direct WebSocket upgrades, then upgrade to WebSocket automatically when supported.
    transports: ['polling', 'websocket'],
    tryAllTransports: true,
    withCredentials: false,
    reconnectionAttempts: 5,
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
    console.warn('Socket connection warning:', error.message);
    // Stop retrying if the server rejects the session (e.g. 400 Session ID unknown across workers)
    // because socket.io resets reconnectionAttempts whenever the initial GET handshake opens.
    if (failedAttempts >= 3) {
      socket.io.opts.reconnection = false;
      socket.disconnect();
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
