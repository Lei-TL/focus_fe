import { AxiosError } from 'axios';

import { apiClient } from '@/core/api/client';
import { tokenStore } from '@/core/auth/token-store';
import { getWeeklyStats, listSessionHistory } from '@/services/session-history-service';

jest.mock('@/core/auth/token-store', () => ({
  tokenStore: { getSessionEpoch: jest.fn(), getAccessToken: () => null },
}));
const epoch = jest.mocked(tokenStore.getSessionEpoch);

beforeEach(() => { epoch.mockReturnValue(1); });
afterEach(() => { apiClient.defaults.adapter = undefined; });

test('preservesZeroAndNull', async () => {
  const data = {
    items: [
      { sessionId: 'B', creditedSeconds: 0, scoringLocalDate: '2026-12-10', status: 'Completed' },
      { sessionId: 'A', creditedSeconds: null, scoringLocalDate: null, status: 'FutureStatus' },
    ],
    nextCursor: 'next==', unknownDateCount: 1,
  };
  apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: 'OK', headers: {}, data });
  await expect(listSessionHistory({ pageSize: 2 })).resolves.toEqual(data);
});

test('sends the supplied week and preserves missing totals, unknown groups and actual zero days', async () => {
  const data = {
    weekStart: '2026-12-07', creditedSeconds: null, partial: true, unknownDateCount: 1,
    days: [
      { date: '2026-12-07', creditedSeconds: null, partial: true },
      { date: '2026-12-08', creditedSeconds: 0, partial: false },
    ],
    byTaskType: [{ taskType: null, creditedSeconds: 0 }],
    byProject: [{ projectName: null, creditedSeconds: 0 }],
  };
  let request;
  apiClient.defaults.adapter = async (config) => {
    request = { method: config.method, url: config.url, params: config.params };
    return { config, status: 200, statusText: 'OK', headers: {}, data };
  };
  await expect(getWeeklyStats(data.weekStart)).resolves.toEqual(data);
  expect(request).toEqual({ method: 'get', url: '/stats/weekly', params: { weekStart: data.weekStart } });
});

test('dropsLateAccountResponse', async () => {
  apiClient.defaults.adapter = async (config) => {
    epoch.mockReturnValue(2);
    return { config, status: 200, statusText: 'OK', headers: {}, data: { items: [{ sessionId: 'previous' }] } };
  };
  await expect(listSessionHistory()).rejects.toMatchObject({ code: 'ERR_CANCELED' });
});

test('network failures remain retryable and an explicit abort stays detectable', async () => {
  apiClient.defaults.adapter = async (config) => {
    throw new AxiosError('Offline', 'ERR_NETWORK', config);
  };
  await expect(listSessionHistory()).rejects.toMatchObject({ code: 'network' });
  await expect(getWeeklyStats('2026-12-07')).rejects.toMatchObject({ code: 'network' });
  const controller = new AbortController();
  controller.abort();
  await expect(listSessionHistory({}, controller.signal)).rejects.toMatchObject({ code: 'ERR_CANCELED' });
});
