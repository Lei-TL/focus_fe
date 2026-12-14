import { clearMonthlyTreeCache, getMonthlyTree, peekMonthlyTree, type MonthlyTreeSnapshot } from './monthly-tree-service';

const mockRequest = jest.fn();
let mockEpoch = 1;
jest.mock('@/core/api/client', () => ({ apiClient: { get: (...args: unknown[]) => mockRequest(...args) } }));
jest.mock('@/core/auth/token-store', () => ({ tokenStore: { getSessionEpoch: () => mockEpoch } }));

const snapshot: MonthlyTreeSnapshot = {
  month: '2026-11', asOfDate: '2026-11-26', seed: '9223372036854775807',
  rulesVersion: 1, revision: '1', partial: false, unknownMonthCount: 0,
  totalCredit: 0, creditOverflow: false, streak: null, streakIncomplete: true, items: [],
  nextCursor: null, totalSessions: 0, materialized: true, creditedByType: [], validCount: 0, cancelledCount: 0, pendingCount: 0, branchCount: 0, clusters: [], snapshotToken: 'token',
};

beforeEach(() => { mockRequest.mockReset(); mockEpoch = 1; clearMonthlyTreeCache(); });

test('keeps zero credit and nullable scoring evidence without treating an unknown state as a valid leaf', async () => {
  const leaf = {
    id: 'A', serverStartTime: '2026-11-01T01:00:00Z', localDate: '2026-11-01', status: 'unknown',
    placement: 'unknown', taskType: null, flags: [], workItemTitleAtScoring: null,
    projectNameAtScoring: null, qualityScore: null, growthDelta: null, dailyCapApplied: null,
    grossSeconds: 300, effectiveSeconds: 50, creditedSeconds: 0,
  };
  const sessions = [leaf, { ...leaf, id: 'B', creditedSeconds: null, dailyCapApplied: false }];
  mockRequest.mockResolvedValueOnce({ data: {
    ...snapshot, totalSessions: 2, items: [{ id: 'w', title: 'A', sessions }],
  } });
  const result = await getMonthlyTree('user-a', snapshot.month);
  expect(result.snapshot.items[0].sessions).toEqual(sessions);
});

test('preserves lossless seed and returns same-user cached snapshot when network fails', async () => {
  mockRequest.mockResolvedValueOnce({ data: snapshot }).mockRejectedValueOnce(new Error('offline'));
  const fresh = await getMonthlyTree('user-a', '2026-11');
  expect(fresh.snapshot.seed).toBe('9223372036854775807');
  expect(fresh.cached).toBe(false);
  const offline = await getMonthlyTree('user-a', '2026-11');
  expect(offline.cached).toBe(true);
  expect(offline.snapshot).toEqual(snapshot);
});

test('never returns cached snapshot to another user or another session', async () => {
  mockRequest.mockResolvedValueOnce({ data: snapshot }).mockRejectedValue(new Error('offline'));
  await getMonthlyTree('user-a', '2026-11');
  await expect(getMonthlyTree('user-b', '2026-11')).rejects.toThrow('offline');
  mockEpoch++;
  await expect(getMonthlyTree('user-a', '2026-11')).rejects.toThrow('offline');
});

test('discard a response arriving after logout and never repopulate cache', async () => {
  let resolve!: (value: { data: MonthlyTreeSnapshot }) => void;
  mockRequest.mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
  const pending = getMonthlyTree('user-a', '2026-11');
  mockEpoch++;
  clearMonthlyTreeCache();
  resolve({ data: snapshot });
  await expect(pending).rejects.toThrow('Session changed');
  mockRequest.mockRejectedValueOnce(new Error('offline'));
  await expect(getMonthlyTree('user-a', '2026-11')).rejects.toThrow('offline');
});

test('does not expose cached tree after the server rejects access', async () => {
  mockRequest.mockResolvedValueOnce({ data: snapshot }).mockRejectedValueOnce({ response: { status: 403 } }).mockRejectedValueOnce(new Error('offline'));
  await getMonthlyTree('user-a', '2026-11');
  await expect(getMonthlyTree('user-a', '2026-11')).rejects.toEqual({ response: { status: 403 } });
  await expect(getMonthlyTree('user-a', '2026-11')).rejects.toThrow('offline');
});

test.each([401, 403])('invalidates cached first page and concurrent response after page %s', async (status) => {
  let resolve!: (value: { data: MonthlyTreeSnapshot }) => void;
  mockRequest.mockResolvedValueOnce({ data: snapshot })
    .mockImplementationOnce(() => new Promise((r) => { resolve = r; }))
    .mockRejectedValueOnce({ response: { status } })
    .mockRejectedValueOnce(new Error('offline'));
  await getMonthlyTree('user-a', '2026-11');
  const pending = getMonthlyTree('user-a', '2026-11');
  await expect(getMonthlyTree('user-a', '2026-11', undefined, 'next')).rejects.toEqual({ response: { status } });
  resolve({ data: snapshot });
  await expect(pending).rejects.toThrow('Session changed');
  await expect(getMonthlyTree('user-a', '2026-11')).rejects.toThrow('offline');
});

test('does not turn the empty-month quota response into offline cached data', async () => {
  const quota = { response: { status: 429, data: { code: 'TREE_EMPTY_MONTH_QUOTA' } } };
  mockRequest.mockResolvedValueOnce({ data: snapshot }).mockRejectedValueOnce(quota);
  await getMonthlyTree('user-a', '2026-11');
  await expect(getMonthlyTree('user-a', '2026-11')).rejects.toEqual(quota);
});

test('fetches a bounded page by cursor without retaining or serving it as the first page', async () => {
  mockRequest.mockResolvedValueOnce({ data: { ...snapshot, nextCursor: 'next', totalSessions: 2, materialized: false } })
    .mockResolvedValueOnce({ data: snapshot }).mockRejectedValueOnce(new Error('offline'));
  const first = await getMonthlyTree('user-a', '2026-11');
  await getMonthlyTree('user-a', '2026-11', undefined, 'next');
  expect(mockRequest.mock.calls[1][1].params).toEqual({ pageSize: 100, cursor: 'next' });
  const cached = await getMonthlyTree('user-a', '2026-11');
  expect(cached.snapshot.nextCursor).toBe(first.snapshot.nextCursor);
  expect(cached.snapshot.materialized).toBe(false);
});

test('conflict is never replaced by a cached page', async () => {
  mockRequest.mockResolvedValueOnce({ data: snapshot }).mockRejectedValueOnce({ response: { status: 409 } });
  await getMonthlyTree('user-a', '2026-11');
  await expect(getMonthlyTree('user-a', '2026-11', undefined, 'stale')).rejects.toEqual({ response: { status: 409 } });
});

test('cluster drilldown sends its token and does not cache a filtered page as the month', async () => {
  mockRequest.mockResolvedValueOnce({ data: snapshot }).mockResolvedValueOnce({ data: snapshot }).mockRejectedValueOnce(new Error('offline'));
  await getMonthlyTree('user-a', '2026-11');
  await getMonthlyTree('user-a', '2026-11', undefined, null, { id: 'cluster-a', token: 'token-a' });
  expect(mockRequest.mock.calls[1][1].params).toEqual({ pageSize: 30, cluster: 'cluster-a', snapshotToken: 'token-a' });
  expect((await getMonthlyTree('user-a', '2026-11')).snapshot).toEqual(snapshot);
});

test('peek preserves offline provenance for the matching owner and session epoch', async () => {
  mockRequest.mockResolvedValueOnce({ data: snapshot }).mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ data: { ...snapshot, revision: '2' } });
  const fresh = await getMonthlyTree('user-a', snapshot.month);
  expect(peekMonthlyTree('user-a', snapshot.month)).toBe(fresh);

  const offline = await getMonthlyTree('user-a', snapshot.month);
  expect(peekMonthlyTree('user-a', snapshot.month)).toBe(offline);
  expect(offline).toEqual({ ...fresh, cached: true });
  expect(offline.snapshot).toBe(fresh.snapshot);
  expect(peekMonthlyTree('user-b', snapshot.month)).toBeUndefined();
  expect(peekMonthlyTree('user-a', '2026-12')).toBeUndefined();

  const latest = await getMonthlyTree('user-a', snapshot.month);
  expect(peekMonthlyTree('user-a', snapshot.month)).toBe(latest);
  expect(latest.cached).toBe(false);
  mockEpoch++;
  expect(peekMonthlyTree('user-a', snapshot.month)).toBeUndefined();
});
