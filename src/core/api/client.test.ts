import * as SecureStore from 'expo-secure-store';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';

import { refresh as requestRefresh } from '@/core/api/auth';
import { apiClient, RefreshFailedError, refreshTokens } from '@/core/api/client';
import { subscribeExpired } from '@/core/auth/auth-events';
import { tokenStore } from '@/core/auth/token-store';
import type { TokenPair } from '@/domain/auth';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('@/core/api/auth', () => ({
  login: jest.fn(),
  register: jest.fn(),
  refresh: jest.fn(),
}));

const secureStore = SecureStore as jest.Mocked<typeof SecureStore>;
const refreshMock = requestRefresh as jest.Mock;

function tokenPair(overrides: Partial<TokenPair> = {}): TokenPair {
  return {
    accessToken: 'access-new',
    refreshToken: 'refresh-new',
    accessExpiresAt: '',
    refreshExpiresAt: '',
    ...overrides,
  };
}

function response(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown
): AxiosResponse {
  return { data, status, statusText: String(status), headers: {}, config };
}

function failure(
  status: number,
  config: InternalAxiosRequestConfig = {} as InternalAxiosRequestConfig
): AxiosError {
  return new AxiosError('Request failed', String(status), config, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data: undefined,
  });
}

function authorizationOf(config: InternalAxiosRequestConfig): string {
  const headers = config.headers as { Authorization?: string; get?: (key: string) => unknown };
  if (typeof headers.get === 'function') {
    return String(headers.get('Authorization') ?? '');
  }
  return String(headers.Authorization ?? '');
}

function deferred<T = void>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
} {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  jest.clearAllMocks();
  tokenStore.clearAccessToken();
  apiClient.defaults.adapter = undefined;
});

describe('apiClient refresh lifecycle', () => {
  test.each([
    ['get', '/work-items'],
    ['get', '/sessions'],
    ['get', '/tree/months/2026-12'],
    ['delete', '/work-items/w1'],
  ])('does not advertise an empty JSON body for %s %s', async (method, url) => {
    apiClient.defaults.adapter = async (config) => response(config, 200, {});
    const result = await apiClient.request({ method, url });
    expect(result.config.data).toBeUndefined();
    expect(result.config.headers.getContentType()).toBeUndefined();
  });

  test('still sends object payloads as JSON', async () => {
    apiClient.defaults.adapter = async (config) => response(config, 200, {});
    const result = await apiClient.put('/sessions/s1/notes', { version: 0, nextAction: null });
    expect(result.config.headers.getContentType()).toBe('application/json');
    expect(result.config.data).toBe(JSON.stringify({ version: 0, nextAction: null }));
  });

  test('does not dispatch a queued work item write with the next account token', async () => {
    tokenStore.setAccessToken('account-a');
    const tokens: string[] = [];
    apiClient.defaults.adapter = async (config) => {
      tokens.push(authorizationOf(config));
      return response(config, 201, {});
    };
    const write = apiClient.post('/work-items', { title: 'A' });
    const signOut = tokenStore.clearAll();
    tokenStore.setAccessToken('account-b');
    await signOut;
    await expect(write).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(tokens).not.toContain('Bearer account-b');
  });

  test.each([401, 409])('drops a late %i without refreshing or retrying a previous account write', async (status) => {
    const started = deferred();
    const pending = deferred();
    let calls = 0;
    tokenStore.setAccessToken('account-a');
    secureStore.getItemAsync.mockResolvedValue('next-refresh');
    refreshMock.mockResolvedValue(tokenPair());
    apiClient.defaults.adapter = async (config) => {
      calls++;
      started.resolve();
      await pending.promise;
      throw failure(status, config);
    };
    const write = apiClient.put('/sessions/a/notes', { version: 0, quickNote: 'A' });
    await started.promise;
    await tokenStore.clearAll();
    tokenStore.setAccessToken('account-b');
    pending.resolve();
    await expect(write).rejects.toMatchObject({ code: 'ERR_CANCELED' });
    expect(calls).toBe(1);
    expect(refreshMock).not.toHaveBeenCalled();
    expect(tokenStore.getAccessToken()).toBe('account-b');
  });

  test('an old refresh failure cannot clear the new account or join its refresh', async () => {
    const started = deferred();
    const previous = deferred<TokenPair>();
    const expired = jest.fn();
    const unsubscribe = subscribeExpired(expired);
    secureStore.getItemAsync.mockResolvedValue('current-refresh');
    refreshMock.mockImplementationOnce(() => {
      started.resolve();
      return previous.promise;
    }).mockResolvedValueOnce(tokenPair({ accessToken: 'b-rotated' }));
    tokenStore.setAccessToken('account-a');
    apiClient.defaults.adapter = async (config) => {
      if (authorizationOf(config) === 'Bearer b-rotated') return response(config, 200, 'B');
      throw failure(401, config);
    };
    try {
      const first = apiClient.get('/sessions');
      await started.promise;
      await tokenStore.clearAll();
      tokenStore.setAccessToken('account-b');
      const second = apiClient.get('/sessions');
      const settled = Promise.allSettled([first, second]);
      previous.reject(failure(401));
      const [oldResult, currentResult] = await settled;
      expect(oldResult).toMatchObject({ status: 'rejected', reason: { code: 'ERR_CANCELED' } });
      expect(currentResult).toMatchObject({ status: 'fulfilled', value: { data: 'B' } });
      expect(refreshMock).toHaveBeenCalledTimes(2);
      expect(expired).not.toHaveBeenCalled();
      expect(tokenStore.getAccessToken()).toBe('b-rotated');
    } finally {
      unsubscribe();
    }
  });

  test('refresh401sAreSerializedAndEachRequestRetriesOnce', async () => {
    let refreshCalls = 0;
    let adapterCalls = 0;
    refreshMock.mockImplementation(async () => {
      refreshCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return tokenPair();
    });
    secureStore.getItemAsync.mockResolvedValue('refresh-old');
    secureStore.setItemAsync.mockResolvedValue();
    tokenStore.setAccessToken('access-old');

    apiClient.defaults.adapter = (async (config: InternalAxiosRequestConfig) => {
      adapterCalls += 1;
      if (authorizationOf(config) === 'Bearer access-new') {
        return response(config, 200, { ok: true });
      }
      throw failure(401, config);
    }) as AxiosAdapter;

    const [first, second] = await Promise.all([
      apiClient.get('/protected'),
      apiClient.get('/protected'),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(refreshCalls).toBe(1);
    expect(secureStore.setItemAsync).toHaveBeenCalledTimes(1);
    expect(secureStore.setItemAsync).toHaveBeenCalledWith('focus.refreshToken', 'refresh-new');
    expect(tokenStore.getAccessToken()).toBe('access-new');
    expect(adapterCalls).toBe(4);
  });

  test('protectedRequestRetriesAtMostOnce', async () => {
    let refreshCalls = 0;
    let adapterCalls = 0;
    refreshMock.mockImplementation(async () => {
      refreshCalls += 1;
      return tokenPair();
    });
    secureStore.getItemAsync.mockResolvedValue('refresh-old');
    secureStore.setItemAsync.mockResolvedValue();
    tokenStore.setAccessToken('access-old');

    apiClient.defaults.adapter = (async (config: InternalAxiosRequestConfig) => {
      adapterCalls += 1;
      throw failure(401, config);
    }) as AxiosAdapter;

    await expect(apiClient.get('/protected')).rejects.toBeTruthy();
    expect(refreshCalls).toBe(1);
    expect(adapterCalls).toBe(2);
  });

  test('refreshStorageFailureDoesNotPublishNewAccessToken', async () => {
    refreshMock.mockResolvedValue(tokenPair());
    secureStore.getItemAsync.mockResolvedValue('refresh-old');
    secureStore.setItemAsync.mockRejectedValue(new Error('secure store write failed'));
    tokenStore.setAccessToken('access-old');

    await expect(refreshTokens()).rejects.toThrow('secure store write failed');
    expect(tokenStore.getAccessToken()).toBe('access-old');
  });

  test('refreshReturnsDefinitiveFailureOn401', async () => {
    refreshMock.mockRejectedValue(failure(401));
    secureStore.getItemAsync.mockResolvedValue('refresh-old');

    await expect(refreshTokens()).rejects.toBeInstanceOf(RefreshFailedError);
    await expect(refreshTokens()).rejects.toMatchObject({ kind: 'definitive' });
  });

  test('refreshReturnsTransientFailureOnNetworkError', async () => {
    refreshMock.mockRejectedValue(new AxiosError('Network Error'));
    secureStore.getItemAsync.mockResolvedValue('refresh-old');

    await expect(refreshTokens()).rejects.toMatchObject({ kind: 'transient' });
  });

  test('interceptorClearsCredentialsAndEmitsExpiredOnDefinitiveRefresh401', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeExpired(listener);
    refreshMock.mockRejectedValue(failure(401));
    secureStore.getItemAsync.mockResolvedValue('refresh-old');
    secureStore.deleteItemAsync.mockResolvedValue();
    tokenStore.setAccessToken('access-old');
    apiClient.defaults.adapter = (async (config: InternalAxiosRequestConfig) => {
      throw failure(401, config);
    }) as AxiosAdapter;

    await expect(apiClient.get('/protected')).rejects.toMatchObject({ response: { status: 401 } });

    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith('focus.refreshToken');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(tokenStore.getAccessToken()).toBeNull();
    unsubscribe();
  });

  test('transientRefreshFailureKeepsRefreshTokenAndDoesNotEmitExpired', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeExpired(listener);
    refreshMock.mockRejectedValue(new AxiosError('Network Error'));
    secureStore.getItemAsync.mockResolvedValue('refresh-old');
    apiClient.defaults.adapter = (async (config: InternalAxiosRequestConfig) => {
      throw failure(401, config);
    }) as AxiosAdapter;

    await expect(apiClient.get('/protected')).rejects.toBeTruthy();

    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  test('concurrent401sWhenRefreshDefinitivelyFailsClearAndEmitExactlyOnce', async () => {
    const listener = jest.fn();
    const unsubscribe = subscribeExpired(listener);
    refreshMock.mockRejectedValue(failure(401));
    secureStore.getItemAsync.mockResolvedValue('refresh-old');
    secureStore.deleteItemAsync.mockResolvedValue();
    tokenStore.setAccessToken('access-old');
    let adapterCalls = 0;
    apiClient.defaults.adapter = (async (config: InternalAxiosRequestConfig) => {
      adapterCalls += 1;
      throw failure(401, config);
    }) as AxiosAdapter;

    const results = await Promise.allSettled([
      apiClient.get('/protected'),
      apiClient.get('/protected'),
    ]);

    expect(results.every((result) => result.status === 'rejected')).toBe(true);
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(secureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith('focus.refreshToken');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(adapterCalls).toBe(2);
    unsubscribe();
  });

  test('logoutDuringRefreshPersistDoesNotPublishAccessToken', async () => {
    refreshMock.mockResolvedValue(tokenPair());
    secureStore.getItemAsync.mockResolvedValue('refresh-old');
    secureStore.deleteItemAsync.mockResolvedValue();
    const writeStarted = deferred();
    const writePending = deferred();
    secureStore.setItemAsync.mockImplementation(() => {
      writeStarted.resolve();
      return writePending.promise;
    });
    tokenStore.setAccessToken('access-old');

    const refreshPromise = refreshTokens();
    await writeStarted.promise;

    const logout = tokenStore.clearAll();
    expect(tokenStore.getAccessToken()).toBeNull();

    writePending.resolve();
    await expect(refreshPromise).rejects.toMatchObject({ kind: 'invalidated' });
    await logout;
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(secureStore.setItemAsync).toHaveBeenCalledWith('focus.refreshToken', 'refresh-new');
    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith('focus.refreshToken');
  });
});
