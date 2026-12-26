import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, createApiClient } from '../api/apiClient';
import { toImageFile } from '../services/imageService';
import { disablePush } from '../services/pushNotifications';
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

  // Signing out also stops the notifications on this phone. An expired session does not.
  const logout = async () => {
    await disablePush(api).catch(() => {});
    await clearSession();
  };

  const updateUser = async (next) => {
    const session = sessionRef.current;
    if (!session || !next || Number(next.id) !== Number(session.user?.id)) return;
    const merged = { ...session.user, ...next };
    sessionRef.current = { ...session, user: merged };
    setUser(merged);
    await saveAuthSession(session.token, merged);
  };

  // The current photo only changes once the server has stored the new one.
  const updateAvatar = async (asset, onProgress) => {
    const { file, error: imageError } = toImageFile(asset);
    if (imageError) return { success: false, error: imageError };
    try {
      const response = await api.uploadAvatar(file, { onProgress });
      await updateUser(response.user);
      return { success: true };
    } catch (requestError) {
      return { success: false, error: requestError?.message || 'The photo could not be uploaded.' };
    }
  };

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
    // The stored user can be old, for example when the photo was changed on another phone.
    api.getProfile().then(({ user: latest }) => updateUser(latest)).catch(() => {});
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
  const verifyEmail = (email, code) => run(() => api.verifyEmail(email.trim().toLowerCase(), code));
  const resendVerification = (email) => run(() => api.resendVerification(email.trim().toLowerCase()));
  const forgotPassword = (email) => run(() => api.forgotPassword(email.trim().toLowerCase()));
  const resetPassword = (email, code, password, confirmPassword) => run(() => api.resetPassword(email.trim().toLowerCase(), code, password, confirmPassword));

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
    logout,
    updateAvatar,
    restoreSession,
  }), [api, status, user, error]);

  return <AuthenticationContext.Provider value={value}>{children}</AuthenticationContext.Provider>;
}

export function useAuthentication() {
  const context = useContext(AuthenticationContext);
  if (!context) throw new Error('useAuthentication must be used inside an AuthenticationProvider');
  return context;
}
