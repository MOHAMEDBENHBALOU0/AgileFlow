import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/env';
import { useAuthentication } from './AuthenticationContext';
import { getNotificationApiErrorMessage, normalizeNotification } from '../services/notificationService';
import { navigateFromNotification } from '../navigation/navigationRef';

const NotificationContext = createContext(null);
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');

export function NotificationProvider({ children }) {
  const { api, status: authStatus } = useAuthentication();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [preferences, setPreferences] = useState(null);
  const [pagination, setPagination] = useState({ hasMore: false, nextBefore: null });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);

  const refresh = useCallback(async ({ append = false } = {}) => {
    setIsLoading(true);
    try {
      const response = await api.listNotifications({ limit: 30, before: append ? pagination.nextBefore : undefined });
      const records = (response.notifications || []).map(normalizeNotification);
      setNotifications((current) => append ? [...current, ...records] : records);
      setPagination(response.pagination || { hasMore: false, nextBefore: null });
      const count = await api.getUnreadNotificationCount(); setUnreadCount(Number(count.count || 0));
      setError(null); return records;
    } catch (requestError) { setError(getNotificationApiErrorMessage(requestError)); return null; }
    finally { setIsLoading(false); }
  }, [api, pagination.nextBefore]);

  const loadPreferences = useCallback(async () => { try { const response = await api.getNotificationPreferences(); setPreferences(response.preferences); return response.preferences; } catch (requestError) { setError(getNotificationApiErrorMessage(requestError)); return null; } }, [api]);
  const updatePreferences = useCallback(async (next) => { try { const response = await api.updateNotificationPreferences(next); setPreferences(response.preferences); return { success: true, preferences: response.preferences }; } catch (requestError) { const message = getNotificationApiErrorMessage(requestError); setError(message); return { success: false, error: message }; } }, [api]);
  const markRead = useCallback(async (id) => { try { await api.markNotificationRead(id); setNotifications((current) => { const target = current.find((item) => item.id === Number(id)); if (target && !target.readAt) setUnreadCount((count) => Math.max(0, count - 1)); return current.map((item) => item.id === Number(id) ? { ...item, readAt: item.readAt || new Date().toISOString() } : item); }); return { success: true }; } catch (requestError) { const message = getNotificationApiErrorMessage(requestError); setError(message); return { success: false, error: message }; } }, [api]);
  const markAllRead = useCallback(async () => { try { await api.markAllNotificationsRead(); setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() }))); setUnreadCount(0); return { success: true }; } catch (requestError) { const message = getNotificationApiErrorMessage(requestError); setError(message); return { success: false, error: message }; } }, [api]);

  const registerPushToken = useCallback(async () => {
    if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('default', { name: 'default', importance: Notifications.AndroidImportance.DEFAULT });
    const permission = await Notifications.getPermissionsAsync();
    const finalPermission = permission.status === 'granted' ? permission : await Notifications.requestPermissionsAsync();
    if (finalPermission.status !== 'granted') return false;
    const token = (await Notifications.getExpoPushTokenAsync()).data;
    await api.registerPushToken(token, Platform.OS); return true;
  }, [api]);

  useEffect(() => {
    if (authStatus !== 'authenticated') { socketRef.current?.disconnect(); socketRef.current = null; setNotifications([]); setUnreadCount(0); return undefined; }
    refresh(); loadPreferences(); registerPushToken().catch(() => {});
    const socket = io(SOCKET_URL, { autoConnect: false }); socketRef.current = socket;
    (async () => { const token = await api.getAuthToken?.(); if (token) { socket.auth = { token }; socket.connect(); } })();
    socket.on('notification:new', (notification) => { const normalized = normalizeNotification(notification); setNotifications((current) => current.some((item) => item.id === normalized.id) ? current : [normalized, ...current]); setUnreadCount((count) => count + 1); });
    // Its notifications were deleted with it, so the list and the badge must be read again.
    socket.on('workspace:deleted', () => refresh());
    socket.on('connect', () => refresh());
    const responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => navigateFromNotification(response.notification.request.content.data));
    Notifications.getLastNotificationResponseAsync().then((response) => { if (response) navigateFromNotification(response.notification.request.content.data); }).catch(() => {});
    return () => { responseSubscription.remove(); socket.disconnect(); socketRef.current = null; };
  }, [api, authStatus]);

  const value = useMemo(() => ({ notifications, unreadCount, preferences, pagination, isLoading, error, refresh, loadPreferences, updatePreferences, markRead, markAllRead, registerPushToken }), [notifications, unreadCount, preferences, pagination, isLoading, error, refresh, loadPreferences, updatePreferences, markRead, markAllRead, registerPushToken]);
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications() { const context = useContext(NotificationContext); if (!context) throw new Error('useNotifications must be used inside a NotificationProvider'); return context; }
