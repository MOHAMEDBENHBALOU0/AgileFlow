import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, createApiClient } from '../api/apiClient';
import { clearAuthSession, readAuthSession, saveAuthSession } from '../services/secureAuthStorage';

const AuthenticationContext = createContext(null);

function isExpired(token) {
  try {
    const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = encoded + '='.repeat((4 - (encoded.length % 4)) % 4);
    const payload = JSON.parse(globalThis.atob(padded));
    return typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

export function AuthenticationProvider({ children }) {
  const sessionRef = useRef(null);
  const [status, setStatus] = useState('restoring');
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);

  const clearSession = async () => {
    sessionRef.current = null;
    setUser(null);
    setStatus('unauthenticated');
    await clearAuthSession();
  };

  const api = useMemo(() => createApiClient({
    getToken: () => sessionRef.current?.token || null,
    onUnauthorized: clearSession,
  }), []);

  const restoreSession = async () => {
    const session = await readAuthSession();
    if (!session || isExpired(session.token)) {
      await clearAuthSession();
      sessionRef.current = null;
      setUser(null);
      setStatus('unauthenticated');
      return null;
    }
    sessionRef.current = session;
    setUser(session.user);
    setStatus('authenticated');
    return session;
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (active) await restoreSession();
      } catch {
        if (active) {
          await clearAuthSession();
          setStatus('unauthenticated');
        }
      }
    })();
    return () => { active = false; };
  }, []);

  const run = async (operation) => {
    setError(null);
    try {
      return await operation();
    } catch (requestError) {
      const normalized = requestError instanceof ApiError
        ? requestError
        : new ApiError(requestError?.message || 'Something went wrong. Please try again.', {
          status: requestError?.status || 0,
          code: requestError?.code || null,
          cause: requestError,
        });
      setError(normalized);
      throw normalized;
    }
  };

  const login = (email, password) => run(async () => {
    const result = await api.login(email.trim().toLowerCase(), password);
    sessionRef.current = { token: result.token, user: result.user };
    await saveAuthSession(result.token, result.user);
    setUser(result.user);
    setStatus('authenticated');
    return result;
  });

  const register = (data) => run(() => api.register(data));
  const verifyEmail = (token) => run(() => api.verifyEmail(token));
  const resendVerification = (email) => run(() => api.resendVerification(email.trim().toLowerCase()));
  const forgotPassword = (email) => run(() => api.forgotPassword(email.trim().toLowerCase()));
  const resetPassword = (token, password, confirmPassword) => run(() => api.resetPassword(token, password, confirmPassword));

  const value = useMemo(() => ({
    api,
    status,
    user,
    error,
    clearError: () => setError(null),
    login,
    register,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetPassword,
    logout: clearSession,
    restoreSession,
  }), [api, status, user, error]);

  return <AuthenticationContext.Provider value={value}>{children}</AuthenticationContext.Provider>;
}

export function useAuthentication() {
  const context = useContext(AuthenticationContext);
  if (!context) throw new Error('useAuthentication must be used inside an AuthenticationProvider');
  return context;
}
