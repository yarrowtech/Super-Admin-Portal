import { useEffect, useReducer } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/backend';

// Only a change signal crosses the socket. Each view reloads with its own permissions.
export default function useSalesRevision(token, includeVisits = false) {
  const [revision, refresh] = useReducer(value => value + 1, 0);
  useEffect(() => {
    if (!token) return undefined;
    const socket = io(API_BASE_URL.replace(/\/$/, ''), {
      auth: { token }, withCredentials: true, transports: ['websocket'],
    });
    let ready = false;
    let timer;
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(() => { timer = null; refresh(); }, 150);
    };
    socket.on('sales:ready', () => {
      ready = true;
      schedule();
    });
    socket.on('sales:changed', schedule);
    if (includeVisits) socket.on('sales:visit', schedule);
    socket.on('disconnect', () => { ready = false; });
    const resume = () => {
      if (document.visibilityState !== 'visible') return;
      if (!socket.active) socket.connect();
      schedule();
    };
    const fallback = setInterval(() => { if (!ready) resume(); }, 15000);
    document.addEventListener('visibilitychange', resume);
    return () => {
      clearTimeout(timer);
      clearInterval(fallback);
      document.removeEventListener('visibilitychange', resume);
      socket.disconnect();
    };
  }, [token, includeVisits]);
  return [revision, refresh];
}
