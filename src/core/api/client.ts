import type { InternalAxiosRequestConfig } from 'axios';
import { CanceledError, create, isAxiosError } from 'axios';

import { refresh as requestRefresh } from '@/core/api/auth';
import { emitExpired } from '@/core/auth/auth-events';
import { tokenStore } from '@/core/auth/token-store';
import type { TokenPair } from '@/domain/auth';

export type RefreshFailureKind = 'definitive' | 'transient' | 'invalidated';

export class RefreshFailedError extends Error {
  readonly kind: RefreshFailureKind;

  constructor(kind: RefreshFailureKind, message: string) {
    super(message);
    this.name = 'RefreshFailedError';
    this.kind = kind;
  }
}

export const apiClient = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 15_000,
});

function classifyRefreshFailure(error: unknown): RefreshFailureKind {
  if (isAxiosError(error) && error.response?.status === 401) {
    return 'definitive';
  }
  return 'transient';
}

function checkRefreshEpoch(epoch: number): void {
  if (tokenStore.getSessionEpoch() !== epoch) {
    throw new RefreshFailedError('invalidated', 'Session changed during refresh');
  }
}

// One rotation of the refresh token. The rotated refresh token is persisted
// before the new access token is published, and the result is discarded if the
// session epoch changed while the request was in flight (e.g. logout).
export async function refreshTokens(): Promise<TokenPair> {
  const epoch = tokenStore.getSessionEpoch();
  const currentRefreshToken = await tokenStore.getRefreshToken();
  checkRefreshEpoch(epoch);
  if (!currentRefreshToken) {
    throw new RefreshFailedError('definitive', 'No refresh token available');
  }

  let pair: TokenPair;
  try {
    pair = await requestRefresh(currentRefreshToken);
  } catch (error) {
    checkRefreshEpoch(epoch);
    throw new RefreshFailedError(classifyRefreshFailure(error), 'Refresh request failed');
  }

  checkRefreshEpoch(epoch);
  await tokenStore.setRefreshToken(pair.refreshToken);

  // clearAll queues the removal behind an in-progress write. Never delete a newer login here.
  checkRefreshEpoch(epoch);

  tokenStore.setAccessToken(pair.accessToken);
  return pair;
}

let inFlightRefresh: { epoch: number; request: Promise<TokenPair | null> } | null = null;

// Serializes refresh so simultaneous 401 responses share a single rotation and
// clears credentials exactly once when the refresh token is definitively gone.
function refreshOnce(epoch: number): Promise<TokenPair | null> {
  if (inFlightRefresh?.epoch !== epoch) {
    const request = (async () => {
      try {
        return await refreshTokens();
      } catch (error) {
        if (error instanceof RefreshFailedError && error.kind === 'definitive' &&
            tokenStore.getSessionEpoch() === epoch) {
          const clearing = tokenStore.clearAll();
          const signedOutEpoch = tokenStore.getSessionEpoch();
          await clearing.catch(() => undefined);
          if (tokenStore.getSessionEpoch() === signedOutEpoch && !tokenStore.getAccessToken()) {
            emitExpired();
            return null;
          }
        }
        throw error;
      } finally {
        if (inFlightRefresh?.epoch === epoch) inFlightRefresh = null;
      }
    })();
    inFlightRefresh = { epoch, request };
  }
  return inFlightRefresh.request;
}

type RetriableConfig = InternalAxiosRequestConfig & { _authRetried?: boolean; _sessionEpoch?: number };

function assertCurrentAccount(config: RetriableConfig): void {
  if (config._sessionEpoch !== undefined && tokenStore.getSessionEpoch() !== config._sessionEpoch) {
    throw new CanceledError('Session changed');
  }
}

// Capture the requesting account before Axios can yield to a logout or sign-in.
apiClient.interceptors.request.use((config: RetriableConfig) => {
  config._sessionEpoch ??= tokenStore.getSessionEpoch();
  assertCurrentAccount(config);
  const accessToken = tokenStore.getAccessToken();
  if (accessToken) {
    config.headers.set('Authorization', `Bearer ${accessToken}`);
  }
  return config;
}, undefined, { synchronous: true });

apiClient.interceptors.response.use((response) => {
  assertCurrentAccount(response.config);
  return response;
}, async (error) => {
  const config = error?.config as RetriableConfig | undefined;
  if (config) assertCurrentAccount(config);
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (config?._sessionEpoch === undefined || status !== 401 || config._authRetried) {
    return Promise.reject(error);
  }

  config._authRetried = true;
  try {
    // A genuine expiration still needs to reach bootstrap as 401.
    if (await refreshOnce(config._sessionEpoch) === null && !tokenStore.getAccessToken()) {
      return Promise.reject(error);
    }
  } catch {
    assertCurrentAccount(config);
    return Promise.reject(error);
  }
  assertCurrentAccount(config);
  return apiClient.request(config);
});
