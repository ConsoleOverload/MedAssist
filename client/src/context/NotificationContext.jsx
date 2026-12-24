import { createContext, useCallback, useContext, useMemo } from 'react';
import { notificationApi } from '../api/endpoints.js';
import { useApi } from '../hooks/useApi.js';
import { useLiveUpdates } from '../hooks/useLiveUpdates.js';
import { useAuth } from './AuthContext.jsx';

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const { user, hasExpired } = useAuth();
  useLiveUpdates(hasExpired ? null : user?._id);
  const { data, reload } = useApi(user ? ['notifications', user._id] : null, notificationApi.getMine, {
    topics: ['notifications'],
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
