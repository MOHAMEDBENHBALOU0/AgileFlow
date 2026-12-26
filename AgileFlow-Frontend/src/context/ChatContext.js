import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/env';
import { useAuthentication } from './AuthenticationContext';
import useRemovedWorkspaces from '../hooks/useRemovedWorkspaces';
import { getChatApiErrorMessage, normalizeChatConversation, normalizeChatMessage } from '../services/chatService';

const ChatContext = createContext(null);
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');

const SEND_TIMEOUT = 10000;

// Live messages can arrive while history is loading, so the two are joined instead of replaced.
function mergeMessages(current, incoming) {
  const known = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !known.has(item.id))].sort((a, b) => a.id - b.id);
}

export function ChatProvider({ children }) {
  const { api, status: authStatus } = useAuthentication();
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [pagination, setPagination] = useState({ hasMore: false, nextBefore: null });
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);
  const [connectionState, setConnectionState] = useState('offline');
  const [typingUserId, setTypingUserId] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const socketRef = useRef(null);
  const activeRef = useRef(null);
  const requestRef = useRef(null);

  // Tells the server that the open conversation is no longer on screen, then forgets it.
  const closeActive = useCallback(() => {
    if (activeRef.current && socketRef.current?.connected) socketRef.current.emit('chat:leave', activeRef.current);
    activeRef.current = null;
    setActiveConversation(null); setMessages([]); setTypingUserId(null); setOnlineUsers(new Set());
  }, []);

  const leaveConversation = useCallback((conversationId) => {
    if (requestRef.current?.conversationId === Number(conversationId)) { requestRef.current = null; setIsLoading(false); }
    if (activeRef.current?.conversationId === Number(conversationId)) closeActive();
  }, [closeActive]);

  useRemovedWorkspaces((removed) => {
    setConversations((current) => current.filter((item) => !removed.includes(item.workspaceId)));
    if (activeRef.current && removed.includes(activeRef.current.workspaceId)) closeActive();
  });

  const refreshConversations = useCallback(async (workspaceId) => {
    setIsLoading(true);
    try {
      const response = await api.listChatConversations(workspaceId);
      const records = (response.conversations || []).map(normalizeChatConversation);
      setConversations(records); setError(null); return records;
    } catch (requestError) { setError(getChatApiErrorMessage(requestError)); return null; }
    finally { setIsLoading(false); }
  }, [api]);

  const loadConversation = useCallback(async (workspaceId, conversationId) => {
    const request = { conversationId: Number(conversationId) };
    requestRef.current = request;
    const isCurrent = () => requestRef.current === request;
    setIsLoading(true); setError(null);
    try {
      const response = await api.getChatConversation(workspaceId, conversationId);
      const conversation = normalizeChatConversation(response.conversation);
      if (!isCurrent()) return null;
      if (activeRef.current && activeRef.current.conversationId !== request.conversationId) closeActive();
      activeRef.current = { workspaceId: Number(workspaceId), conversationId: request.conversationId };
      setActiveConversation(conversation); setMessages([]);
      const history = await api.listChatMessages(workspaceId, conversationId);
      if (!isCurrent()) return null;
      setMessages((current) => mergeMessages(current, (history.messages || []).map(normalizeChatMessage))); setPagination(history.pagination || { hasMore: false, nextBefore: null });
      setError(null); return conversation;
    } catch (requestError) { if (isCurrent()) setError(getChatApiErrorMessage(requestError)); return null; }
    finally { if (isCurrent()) setIsLoading(false); }
  }, [api, closeActive]);

  const openGroup = useCallback(async (workspaceId) => {
    try { const response = await api.getGroupConversation(workspaceId); const conversation = normalizeChatConversation(response.conversation); await loadConversation(workspaceId, conversation.id); return conversation; }
    catch (requestError) { setError(getChatApiErrorMessage(requestError)); return null; }
  }, [api, loadConversation]);

  const openPrivate = useCallback(async (workspaceId, userId) => {
    try { const response = await api.getPrivateConversation(workspaceId, userId); const conversation = normalizeChatConversation(response.conversation); await loadConversation(workspaceId, conversation.id); return conversation; }
    catch (requestError) { setError(getChatApiErrorMessage(requestError)); return null; }
  }, [api, loadConversation]);

  const loadOlderMessages = useCallback(async () => {
    const active = activeRef.current;
    if (!active || !pagination.hasMore) return [];
    try {
      const response = await api.listChatMessages(active.workspaceId, active.conversationId, { before: pagination.nextBefore });
      const older = (response.messages || []).map(normalizeChatMessage);
      setMessages((current) => [...older, ...current]); setPagination(response.pagination || { hasMore: false, nextBefore: null }); return older;
    } catch (requestError) { setError(getChatApiErrorMessage(requestError)); return null; }
  }, [api, pagination]);

  const sendMessage = useCallback(async (content) => {
    const active = activeRef.current;
    if (!active || !Number.isInteger(Number(active.workspaceId)) || !Number.isInteger(Number(active.conversationId))) {
      return { success: false, error: 'Open a valid conversation before sending a message.' };
    }
    if (!content?.trim() || isSending) return { success: false, error: 'Enter a message first.' };
    setIsSending(true);
    try {
      if (socketRef.current?.connected) {
        const result = await new Promise((resolve) => socketRef.current.timeout(SEND_TIMEOUT).emit('chat:send', { ...active, content }, (timeoutError, answer) => resolve(timeoutError ? null : answer)));
        if (!result?.ok) throw new Error(result?.error || 'The message could not be sent.');
        return { success: true, message: normalizeChatMessage(result.message) };
      }
      const response = await api.sendChatMessage(active.workspaceId, active.conversationId, content);
      const message = normalizeChatMessage(response.message); setMessages((current) => [...current, message]); return { success: true, message };
    } catch (requestError) { const message = getChatApiErrorMessage(requestError); setError(message); return { success: false, error: message }; }
    finally { setIsSending(false); }
  }, [api, isSending]);

  useEffect(() => {
    if (authStatus !== 'authenticated') { socketRef.current?.disconnect(); socketRef.current = null; setConnectionState('offline'); return undefined; }
    const socket = io(SOCKET_URL, { autoConnect: false, auth: { token: undefined } });
    socketRef.current = socket;
    let isMounted = true;
    let hasConnected = false;
    const connectWithToken = async () => {
      const token = await api.getAuthToken?.();
      // The session can end while the token is read, and this socket must then stay closed.
      if (!token || !isMounted) return;
      socket.auth = { token };
      if (!socket.connected) socket.connect();
    };
    // Messages sent while the connection was down are not repeated by the server.
    const loadMissedMessages = async (active) => {
      try {
        const history = await api.listChatMessages(active.workspaceId, active.conversationId, { limit: 100 });
        if (activeRef.current === active) setMessages((current) => mergeMessages(current, (history.messages || []).map(normalizeChatMessage)));
      } catch { /* The conversation stays usable, and reopening it loads the history again. */ }
    };
    // AuthenticationContext keeps the token private; REST remains the fallback if Socket.IO cannot connect.
    socket.on('connect', () => { setConnectionState('online'); const active = activeRef.current; if (active && AppState.currentState !== 'background') { socket.emit('chat:join', active); if (hasConnected) loadMissedMessages(active); } hasConnected = true; });
    socket.on('disconnect', () => { setConnectionState('offline'); setTypingUserId(null); setOnlineUsers(new Set()); });
    socket.on('connect_error', () => setConnectionState('offline'));
    socket.on('chat:message', (message) => { const normalized = normalizeChatMessage(message); if (normalized.conversationId !== activeRef.current?.conversationId) return; setMessages((current) => current.some((item) => item.id === normalized.id) ? current : [...current, normalized]); });
    socket.on('chat:typing', (payload) => { if (Number(payload.conversationId) === activeRef.current?.conversationId) setTypingUserId(payload.isTyping ? Number(payload.userId) : null); });
    socket.on('chat:presence', (payload) => { if (Number(payload.workspaceId) !== activeRef.current?.workspaceId) return; setOnlineUsers((current) => { const next = new Set(current); if (payload.online) next.add(Number(payload.userId)); else next.delete(Number(payload.userId)); return next; }); });
    // The server sends no push for a conversation that is on screen, so it must know when the app is not.
    let wasInBackground = false;
    const appState = AppState.addEventListener('change', (state) => {
      const active = activeRef.current;
      if (state === 'background') { wasInBackground = true; if (active && socket.connected) socket.emit('chat:leave', active); }
      else if (state === 'active' && wasInBackground) { wasInBackground = false; if (active && socket.connected) { socket.emit('chat:join', active); loadMissedMessages(active); } }
    });
    connectWithToken();
    return () => { isMounted = false; appState.remove(); socket.disconnect(); socketRef.current = null; };
  }, [api, authStatus]);

  useEffect(() => {
    const active = activeRef.current; const socket = socketRef.current;
    if (active && socket?.connected) socket.emit('chat:join', active);
  }, [activeConversation]);

  const sendTyping = useCallback((isTyping) => { const active = activeRef.current; if (active && socketRef.current?.connected) socketRef.current.emit('chat:typing', { ...active, isTyping }); }, []);
  const value = useMemo(() => ({ conversations, activeConversation, messages, pagination, isLoading, isSending, error, connectionState, typingUserId, onlineUsers, refreshConversations, loadConversation, leaveConversation, openGroup, openPrivate, loadOlderMessages, sendMessage, sendTyping }), [conversations, activeConversation, messages, pagination, isLoading, isSending, error, connectionState, typingUserId, onlineUsers, refreshConversations, loadConversation, leaveConversation, openGroup, openPrivate, loadOlderMessages, sendMessage, sendTyping]);
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() { const context = useContext(ChatContext); if (!context) throw new Error('useChat must be used inside a ChatProvider'); return context; }
