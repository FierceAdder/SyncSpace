import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';
const OFFLINE = { socket: null, isConnected: false };

const SocketContext = createContext(OFFLINE);

// One connection per login, shared by every chat
export function SocketProvider({ children }) {
  const { token } = useAuth();
  const [value, setValue] = useState(OFFLINE);

  useEffect(() => {
    if (!token) return;
    const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket', 'polling'] });
    socket.on('connect', () => setValue({ socket, isConnected: true }));
    socket.on('disconnect', () => setValue({ socket, isConnected: false }));
    return () => {
      socket.disconnect();
      setValue(OFFLINE);
    };
  }, [token]);

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export const useSocket = () => useContext(SocketContext);
