import { io } from 'socket.io-client';
import api from './api';

// Derive socket root URL from axios baseURL
const getSocketUrl = () => {
  const apiBase = api.defaults.baseURL || 'http://localhost:5226/api';
  return apiBase.replace(/\/api\/?$/, '');
};

let socket;

export const initiateSocketConnection = () => {
  if (socket) return socket;
  
  const url = getSocketUrl();
  console.log(`🔌 Connecting to socket server at: ${url}`);
  
  socket = io(url, {
    transports: ['websocket', 'polling'],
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
