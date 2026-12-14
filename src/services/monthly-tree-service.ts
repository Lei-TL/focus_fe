import { apiClient } from '@/core/api/client';
import { tokenStore } from '@/core/auth/token-store';
import type { components } from '@/core/api/generated/schema';

export type TreeSession = components['schemas']['TreeSession'];
export type MonthlyTreeSnapshot = components['schemas']['TreeMonthSnapshot'];
export type TreeLoad = { snapshot: MonthlyTreeSnapshot; cached: boolean; loadedAt: number };

// Per-session memory cache deliberately avoids a persistent write that could
// complete after logout. The epoch is advanced synchronously by clearAll().
const cache = new Map<string, TreeLoad>();
let cacheEpoch = -1;
let requestGeneration = 0;
export function clearMonthlyTreeCache(): void { cache.clear(); cacheEpoch = -1; requestGeneration++; }

/** Reuse the already validated month within its authenticated session. */
export function peekMonthlyTree(userId: string, month: string): TreeLoad | undefined {
  const epoch = tokenStore.getSessionEpoch();
  return cacheEpoch === epoch ? cache.get(epoch + ':' + userId + ':' + month) : undefined;
}

export async function getMonthlyTree(userId: string, month: string, signal?: AbortSignal, cursor?: string | null, cluster?: { id: string; token: string }): Promise<TreeLoad> {
  const epoch = tokenStore.getSessionEpoch();
  if (cacheEpoch !== epoch) { cache.clear(); cacheEpoch = epoch; }
  const generation = requestGeneration;
  const key = `${epoch}:${userId}:${month}`;
  try {
    const response = await apiClient.get<MonthlyTreeSnapshot>(`/tree/months/${encodeURIComponent(month)}`, { signal, params: { pageSize: cluster ? 30 : 100, ...(cursor ? { cursor } : {}), ...(cluster ? { cluster: cluster.id, snapshotToken: cluster.token } : {}) } });
    if (tokenStore.getSessionEpoch() !== epoch || generation !== requestGeneration || signal?.aborted) throw new Error('Session changed');
    const data = response.data;
    if (!data || data.month !== month || !Array.isArray(data.items) || typeof data.seed !== 'string' ||
      !Number.isSafeInteger(data.totalSessions) || data.totalSessions < 0 ||
      (data.nextCursor !== null && typeof data.nextCursor !== 'string') || typeof data.materialized !== 'boolean' ||
      typeof data.snapshotToken !== 'string' || !Array.isArray(data.clusters) || data.clusters.length > 384 ||
      data.clusters.some((group) => !group.id || !Number.isSafeInteger(group.count) || group.count < 1 ||
        !['valid', 'invalid', 'cancelled', 'unknown'].includes(group.status) || !['branch', 'pending', 'unknown'].includes(group.placement)) ||
      !Array.isArray(data.creditedByType) || data.items.reduce((n, item) => n + (Array.isArray(item.sessions) ? item.sessions.length : 101), 0) > 100 ||
      data.items.some((item) => !Array.isArray(item.sessions) || item.sessions.some((session) =>
        !['valid', 'invalid', 'cancelled', 'unknown'].includes(session.status) ||
        !['branch', 'pending', 'unknown'].includes(session.placement)))) {
      throw new Error('Invalid tree response');
    }
    const result: TreeLoad = { snapshot: data, cached: false, loadedAt: Date.now() };
    if (!cursor && !cluster) {
      cache.delete(key);
      cache.set(key, result);
      while (cache.size > 12) { const oldest = cache.keys().next().value; if (oldest) cache.delete(oldest); else break; }
    }
    return result;
  } catch (error) {
    if (tokenStore.getSessionEpoch() !== epoch || generation !== requestGeneration) throw new Error('Session changed');
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 401 || status === 403) { clearMonthlyTreeCache(); throw error; }
    if (signal?.aborted) throw new Error('Session changed');
    // An auth failure must never expose stale data after access was revoked.
    if (cursor || cluster || (status !== undefined && status < 500)) throw error;
    const saved = cache.get(key);
    if (saved) {
      const offline = { ...saved, cached: true };
      // A lookup opened from the Garden must keep the offline provenance.
      cache.set(key, offline);
      return offline;
    }
    throw error;
  }
}
