import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import api from '../api/api';
import { useAuth } from './AuthContext';
import { useSocket } from './SocketContext';

const NONE = { notifications: [], unread: [] };

const NotificationsContext = createContext(null);

// Same rule as the server: opening a group leaves its chats unread
const covers = ({ resource, group, all }, n) =>
  all || (resource ? n.resource === resource : n.group === group && n.type !== 'comment');

export function NotificationsProvider({ children }) {
  const { token } = useAuth();
  const { socket, isConnected } = useSocket();
  const [data, setData] = useState(NONE);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const fresh = await api.getNotifications();
      if (request === latest.current) setData(fresh);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    }
  }, []);

  // Again after every reconnect, for whatever was missed meanwhile
  useEffect(() => {
    if (token) refresh();
    return () => { latest.current++; };
  }, [token, isConnected, refresh]);

  useEffect(() => {
    if (!token) setData(NONE);
  }, [token]);

  useEffect(() => {
    if (!socket) return;
    socket.on('notification', refresh);
    return () => socket.off('notification', refresh);
  }, [socket, refresh]);

  const markRead = useCallback((which) => {
    setData(prev => ({
      unread: prev.unread.filter(n => !covers(which, n)),
      notifications: prev.notifications.map(n =>
        covers(which, { group: n.Group?._id, resource: n.Resource?._id, type: n.Type }) ? { ...n, Read: true } : n),
    }));
    // Not refreshed here: whatever is unread again would be marked again, without end
    api.markNotificationsRead(which).catch(err => console.error('Could not mark as read:', err));
  }, []);

  // { group }: anything new in it. { resource }: new messages in its chat. Neither: anything at all.
  const hasUnread = ({ group, resource } = {}) => data.unread.some(n =>
    resource ? n.resource === resource && n.type === 'comment' : !group || n.group === group);

  // Everything in a group that opening it counts as seeing
  const newInGroup = (group) => data.unread.filter(n => covers({ group }, n)).length;

  return (
    <NotificationsContext.Provider value={{ items: data.notifications, unreadCount: data.unread.length, hasUnread, newInGroup, markRead }}>
      {children}
    </NotificationsContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationsContext);
