import React from 'react';
import { act, create } from 'react-test-renderer';
import { AuthenticationProvider, useAuthentication } from '../src/context/AuthenticationContext';

const mockApi = {
  login: jest.fn(),
  register: jest.fn(),
  verifyEmail: jest.fn(),
  resendVerification: jest.fn(),
  forgotPassword: jest.fn(),
  resetPassword: jest.fn(),
  getProfile: jest.fn().mockRejectedValue(new Error('offline')),
  uploadAvatar: jest.fn(),
};

jest.mock('../src/services/secureAuthStorage', () => ({
  saveAuthSession: jest.fn(),
  readAuthSession: jest.fn().mockResolvedValue(null),
  clearAuthSession: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../src/api/apiClient', () => ({
  ApiError: class ApiError extends Error {},
  createApiClient: jest.fn(() => mockApi),
}));

jest.mock('../src/services/pushNotifications', () => ({ disablePush: jest.fn() }));

import { disablePush } from '../src/services/pushNotifications';
import { clearAuthSession, readAuthSession, saveAuthSession } from '../src/services/secureAuthStorage';

let auth;
function Probe() {
  auth = useAuthentication();
  return null;
}

describe('AuthenticationContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    readAuthSession.mockResolvedValue(null);
    disablePush.mockResolvedValue(undefined);
    mockApi.login.mockResolvedValue({ token: 'header.eyJleHAiOjQxMDI0NDQ4MDB9.fingerprint', user: { id: 1, fullName: 'Alex', email: 'alex@example.com' } });
  });

  test('restores no session, logs in, and securely persists the session', async () => {
    await act(async () => { create(<AuthenticationProvider><Probe /></AuthenticationProvider>); });
    expect(auth.status).toBe('unauthenticated');

    await act(async () => { await auth.login('alex@example.com', 'StrongPass1'); });
    expect(auth.status).toBe('authenticated');
    expect(auth.user.email).toBe('alex@example.com');
    expect(saveAuthSession).toHaveBeenCalledWith('header.eyJleHAiOjQxMDI0NDQ4MDB9.fingerprint', auth.user);
  });

  test('restores a valid persisted session and logs out', async () => {
    const session = { token: 'header.eyJleHAiOjQxMDI0NDQ4MDB9.fingerprint', user: { id: 2, fullName: 'Sam', email: 'sam@example.com' } };
    await act(async () => { create(<AuthenticationProvider><Probe /></AuthenticationProvider>); });
    readAuthSession.mockResolvedValue(session);
    await act(async () => { await auth.restoreSession(); });
    expect(auth.status).toBe('authenticated');
    expect(auth.user.id).toBe(2);

    await act(async () => { await auth.logout(); });
    expect(auth.status).toBe('unauthenticated');
    expect(clearAuthSession).toHaveBeenCalled();
  });

  test('stops the push notifications of this phone before the session ends, and signs out even if that fails', async () => {
    await act(async () => { create(<AuthenticationProvider><Probe /></AuthenticationProvider>); });
    await act(async () => { await auth.login('alex@example.com', 'StrongPass1'); });
    clearAuthSession.mockClear();
    disablePush.mockImplementation(async () => { expect(clearAuthSession).not.toHaveBeenCalled(); throw new Error('offline'); });
    await act(async () => { await auth.logout(); });
    expect(disablePush).toHaveBeenCalledWith(mockApi);
    expect(auth.status).toBe('unauthenticated');
  });

  test('exposes backend authentication failures to callers', async () => {
    mockApi.login.mockRejectedValue(Object.assign(new Error('Invalid email or password'), { status: 401, code: 'INVALID_CREDENTIALS' }));
    await act(async () => { create(<AuthenticationProvider><Probe /></AuthenticationProvider>); });

    await act(async () => {
      try { await auth.login('alex@example.com', 'wrong'); } catch { /* expected */ }
    });
    expect(auth.error.message).toBe('Invalid email or password');
  });

  test('stores a new profile photo in the session, and keeps the old one when the upload fails', async () => {
    mockApi.getProfile.mockRejectedValue(new Error('offline'));
    await act(async () => { create(<AuthenticationProvider><Probe /></AuthenticationProvider>); });
    await act(async () => { await auth.login('alex@example.com', 'StrongPass1'); });
    const asset = { uri: 'file:///cache/me.jpg', mimeType: 'image/jpeg' };
    mockApi.uploadAvatar.mockResolvedValue({ user: { id: 1, fullName: 'Alex', email: 'alex@example.com', avatarUrl: '/media/images/new.jpg' } });
    await act(async () => { expect(await auth.updateAvatar(asset)).toEqual({ success: true }); });
    expect(auth.user.avatarUrl).toBe('/media/images/new.jpg');
    expect(saveAuthSession).toHaveBeenLastCalledWith(expect.any(String), expect.objectContaining({ avatarUrl: '/media/images/new.jpg' }));
    mockApi.uploadAvatar.mockRejectedValue(new Error('The upload was interrupted.'));
    await act(async () => { expect(await auth.updateAvatar(asset)).toMatchObject({ success: false, error: 'The upload was interrupted.' }); });
    expect(auth.user.avatarUrl).toBe('/media/images/new.jpg');
  });
});
