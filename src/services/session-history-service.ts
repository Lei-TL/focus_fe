import * as sessionsApi from '@/core/api/sessions';
import * as statsApi from '@/core/api/stats';
import type { SessionHistory, SessionHistoryQuery, WeeklyStats } from '@/core/api/types';
import { rethrowSessionError } from '@/services/session-error';

export async function listSessionHistory(
  query: SessionHistoryQuery = {},
  signal?: AbortSignal
): Promise<SessionHistory> {
  try {
    return await sessionsApi.listSessionHistory(query, signal);
  } catch (error) {
    rethrowSessionError(error, 'history');
  }
}

export async function getWeeklyStats(
  weekStart: string,
  signal?: AbortSignal
): Promise<WeeklyStats> {
  try {
    return await statsApi.getWeeklyStats(weekStart, signal);
  } catch (error) {
    rethrowSessionError(error, 'weekly');
  }
}
