import { createContext, useCallback, useContext, useMemo } from 'react';
import { notificationApi } from '../api/index.js';
import { useApi } from '../hooks/useApi.js';
import { useAuth } from './AuthContext.jsx';

const NotificationContext = createContext(null);
const POLL_MS = 30000;

export const NotificationProvider = ({ children }) => {
  const { user } = useAuth();
  const { data, reload } = useApi(user ? ['notifications', user._id] : null, notificationApi.getMine, {
    pollMs: POLL_MS,
  });

  const markRead = useCallback(
    async (id) => {
      await notificationApi.markAsRead(id).catch(() => {}); // the next refresh shows the true state
      reload();
    },
    [reload]
  );

  const value = useMemo(
    () => ({ notifications: data?.notifications ?? [], unreadCount: data?.unreadCount ?? 0, markRead }),
    [data, markRead]
  );
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};

export const useNotifications = () => useContext(NotificationContext);
