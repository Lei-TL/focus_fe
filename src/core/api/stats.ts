import { request } from '@/core/api/request';
import type { WeeklyStats } from '@/core/api/types';

export async function getWeeklyStats(
  weekStart: string,
  signal?: AbortSignal
): Promise<WeeklyStats> {
  return request('get', '/stats/weekly', { query: { weekStart }, signal });
}
