import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/env';
import { useAuthentication } from './AuthenticationContext';
import { getNotificationApiErrorMessage, isMeantFor, normalizeNotification } from '../services/notificationService';
import { enablePush, isPushAllowed, isPushSupported } from '../services/pushNotifications';
import { cancelPendingOpen, openFromNotification } from '../navigation/navigationRef';

const NotificationContext = createContext(null);
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');

export function NotificationProvider({ children }) {
  const { api, status: authStatus, user } = useAuthentication();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [preferences, setPreferences] = useState(null);
  const [pagination, setPagination] = useState({ hasMore: false, nextBefore: null });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pushStatus, setPushStatus] = useState(null);
  const pushStatusRef = useRef(null);
  const userIdRef = useRef(null);
  userIdRef.current = user?.id ?? null;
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

  const updatePush = useCallback(async (options) => {
    const next = await enablePush(api, options);
    pushStatusRef.current = next; setPushStatus(next); return next;
  }, [api]);

  // Shows a push while the app is open, unless it was meant for somebody who used this phone before.
  useEffect(() => {
    if (!isPushSupported()) return;
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        const show = isMeantFor(notification.request.content.data, userIdRef.current);
        return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
      },
    });
  }, []);

  useEffect(() => {
    if (authStatus !== 'authenticated') return undefined;
    updatePush({ ask: true });
    if (!isPushSupported()) return undefined;
    let isMounted = true;
    let openedId = null;
    const openTap = (response) => {
      const { identifier, content } = response.notification.request;
      // The tap that started the app can arrive both from the listener and as the last response.
      if (!isMounted || identifier === openedId) return;
      openedId = identifier;
      Notifications.clearLastNotificationResponse(); // Or the next sign-in would open it again.
      const data = content.data || {};
      if (!isMeantFor(data, userIdRef.current)) return;
      openFromNotification(data);
      if (data.notificationId) api.markNotificationRead(data.notificationId).then(() => refresh()).catch(() => {});
    };
    const subscriptions = [
      Notifications.addNotificationResponseReceivedListener(openTap),
      // The new token is passed on, because asking the phone for it here would call this listener again.
      Notifications.addPushTokenListener((devicePushToken) => {
        if (pushStatusRef.current === 'enabled') updatePush({ devicePushToken });
      }),
      // The person may have changed the permission in the phone settings, or been offline before.
      AppState.addEventListener('change', async (state) => {
        if (state !== 'active' || pushStatusRef.current === null) return;
        const allowed = await isPushAllowed().catch(() => false);
        if (isMounted && allowed !== (pushStatusRef.current === 'enabled')) updatePush();
      }),
    ];
    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse) openTap(lastResponse);
    return () => {
      isMounted = false;
      subscriptions.forEach((subscription) => subscription.remove());
      cancelPendingOpen();
      pushStatusRef.current = null; setPushStatus(null);
    };
  }, [api, authStatus, updatePush]);

  useEffect(() => {
    if (authStatus !== 'authenticated') { socketRef.current?.disconnect(); socketRef.current = null; setNotifications([]); setUnreadCount(0); return undefined; }
    refresh(); loadPreferences();
    const socket = io(SOCKET_URL, { autoConnect: false }); socketRef.current = socket;
    let isMounted = true;
    // The session can end while the token is read, and this socket must then stay closed.
    (async () => { const token = await api.getAuthToken?.(); if (token && isMounted) { socket.auth = { token }; socket.connect(); } })();
    socket.on('notification:new', (notification) => { const normalized = normalizeNotification(notification); setNotifications((current) => current.some((item) => item.id === normalized.id) ? current : [normalized, ...current]); setUnreadCount((count) => count + 1); });
    // Its notifications were deleted with it, so the list and the badge must be read again.
    socket.on('workspace:deleted', () => refresh());
    socket.on('connect', () => { refresh(); if (pushStatusRef.current === 'failed') updatePush(); });
    return () => { isMounted = false; socket.disconnect(); socketRef.current = null; };
  }, [api, authStatus]);

  const value = useMemo(() => ({ notifications, unreadCount, preferences, pagination, isLoading, error, refresh, loadPreferences, updatePreferences, markRead, markAllRead, pushStatus, updatePush }), [notifications, unreadCount, preferences, pagination, isLoading, error, refresh, loadPreferences, updatePreferences, markRead, markAllRead, pushStatus, updatePush]);
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications() { const context = useContext(NotificationContext); if (!context) throw new Error('useNotifications must be used inside a NotificationProvider'); return context; }
