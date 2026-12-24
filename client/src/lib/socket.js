
import { io } from 'socket.io-client';
import { API_BASE_URL, getStoredToken } from './api.js';

let socket = null;

export function connectSocket() {
  const token = getStoredToken();

  if (!token) return null;

  if (socket?.connected) {
    socket.auth = { token };
    return socket;
  }

  if (socket) {
    socket.auth = { token };
    socket.connect();
    return socket;
  }

  socket = io(API_BASE_URL || undefined, {
    path: '/socket.io',
    auth: { token },
    autoConnect: true,
    reconnection: true,
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function getSocket() {
  return socket;
}
