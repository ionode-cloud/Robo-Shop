import { io } from 'socket.io-client';
import api from './api';

// Derive Socket.IO URL from the Axios API base URL.
const getSocketUrl = () => {
  const apiBase =
    api.defaults.baseURL ||
    'https://robo-shop.api.ionode.cloud/api';

  return apiBase.replace(/\/api\/?$/, '');
};

let socket = null;

export const initiateSocketConnection = () => {
  if (socket) return socket;

  const url = getSocketUrl();

  socket = io(url, {
    transports: ['websocket', 'polling'],
    withCredentials: true,
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error.message);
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
