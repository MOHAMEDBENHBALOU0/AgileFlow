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

  test('exposes backend authentication failures to callers', async () => {
    mockApi.login.mockRejectedValue(Object.assign(new Error('Invalid email or password'), { status: 401, code: 'INVALID_CREDENTIALS' }));
    await act(async () => { create(<AuthenticationProvider><Probe /></AuthenticationProvider>); });

    await act(async () => {
      try { await auth.login('alex@example.com', 'wrong'); } catch { /* expected */ }
    });
    expect(auth.error.message).toBe('Invalid email or password');
  });
});
