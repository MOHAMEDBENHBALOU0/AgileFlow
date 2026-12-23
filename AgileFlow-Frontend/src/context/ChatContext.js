import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/env';
import { useAuthentication } from './AuthenticationContext';
import useRemovedWorkspaces from '../hooks/useRemovedWorkspaces';
import { getChatApiErrorMessage, normalizeChatConversation, normalizeChatMessage } from '../services/chatService';

const ChatContext = createContext(null);
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');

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

  useRemovedWorkspaces((removed) => {
    setConversations((current) => current.filter((item) => !removed.includes(item.workspaceId)));
    if (activeRef.current && removed.includes(activeRef.current.workspaceId)) {
      activeRef.current = null;
      setActiveConversation(null);
      setMessages([]);
    }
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
    setIsLoading(true); setError(null);
    try {
      const response = await api.getChatConversation(workspaceId, conversationId);
      const conversation = normalizeChatConversation(response.conversation);
      activeRef.current = { workspaceId: Number(workspaceId), conversationId: Number(conversationId) };
      setActiveConversation(conversation); setMessages([]);
      const history = await api.listChatMessages(workspaceId, conversationId);
      setMessages((history.messages || []).map(normalizeChatMessage)); setPagination(history.pagination || { hasMore: false, nextBefore: null });
      setError(null); return conversation;
    } catch (requestError) { setError(getChatApiErrorMessage(requestError)); return null; }
    finally { setIsLoading(false); }
  }, [api]);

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
        const result = await new Promise((resolve) => socketRef.current.emit('chat:send', { ...active, content }, resolve));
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
    const connectWithToken = async () => {
      const token = await api.getAuthToken?.();
      if (token) socket.auth = { token };
      if (token && !socket.connected) socket.connect();
    };
    // AuthenticationContext keeps the token private; REST remains the fallback if Socket.IO cannot connect.
    socket.on('connect', () => { setConnectionState('online'); const active = activeRef.current; if (active) socket.emit('chat:join', active); });
    socket.on('disconnect', () => setConnectionState('offline'));
    socket.on('connect_error', () => setConnectionState('offline'));
    socket.on('chat:message', (message) => { const normalized = normalizeChatMessage(message); if (activeRef.current && normalized.conversationId !== activeRef.current.conversationId) return; setMessages((current) => current.some((item) => item.id === normalized.id) ? current : [...current, normalized]); });
    socket.on('chat:typing', (payload) => setTypingUserId(payload.isTyping ? Number(payload.userId) : null));
    socket.on('chat:presence', (payload) => setOnlineUsers((current) => { const next = new Set(current); if (payload.online) next.add(Number(payload.userId)); else next.delete(Number(payload.userId)); return next; }));
    connectWithToken();
    return () => { socket.disconnect(); socketRef.current = null; };
  }, [api, authStatus]);

  useEffect(() => {
    const active = activeRef.current; const socket = socketRef.current;
    if (active && socket?.connected) socket.emit('chat:join', active);
  }, [activeConversation]);

  const sendTyping = useCallback((isTyping) => { const active = activeRef.current; if (active && socketRef.current?.connected) socketRef.current.emit('chat:typing', { ...active, isTyping }); }, []);
  const value = useMemo(() => ({ conversations, activeConversation, messages, pagination, isLoading, isSending, error, connectionState, typingUserId, onlineUsers, refreshConversations, loadConversation, openGroup, openPrivate, loadOlderMessages, sendMessage, sendTyping }), [conversations, activeConversation, messages, pagination, isLoading, isSending, error, connectionState, typingUserId, onlineUsers, refreshConversations, loadConversation, openGroup, openPrivate, loadOlderMessages, sendMessage, sendTyping]);
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() { const context = useContext(ChatContext); if (!context) throw new Error('useChat must be used inside a ChatProvider'); return context; }
