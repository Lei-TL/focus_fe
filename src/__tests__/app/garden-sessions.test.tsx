import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import GardenSessions from '@/app/garden-sessions';
import type { MonthlyTreeSnapshot, TreeLoad, TreeSession } from '@/services/monthly-tree-service';
import { clearMonthlyTreeCache, getMonthlyTree, peekMonthlyTree } from '@/services/monthly-tree-service';

const mockRouter = { back: jest.fn(), canGoBack: jest.fn(), replace: jest.fn() };
let mockParams: Record<string, string | string[] | undefined>;
let mockUser: string | null;
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => mockRouter,
}));
jest.mock('@/context/auth-context', () => ({
  useAuth: () => ({ status: mockUser ? 'signedIn' : 'signedOut', profile: mockUser ? { id: mockUser } : null }),
}));
jest.mock('@/services/monthly-tree-service', () => ({
  clearMonthlyTreeCache: jest.fn(),
  getMonthlyTree: jest.fn(),
  peekMonthlyTree: jest.fn(),
}));

const fetchTree = jest.mocked(getMonthlyTree);
const peek = jest.mocked(peekMonthlyTree);
const month = '2026-11';

function session(id: string, day: string, overrides?: Partial<TreeSession>): TreeSession {
  return {
    id, localDate: day, placement: 'branch', status: 'valid', grossSeconds: 1800, effectiveSeconds: 1200,
    creditedSeconds: 900, growthDelta: 400, qualityScore: 0.82, taskType: 'Testing',
    serverStartTime: day + 'T08:00:00Z', projectNameAtScoring: null, dailyCapApplied: null,
    workItemTitleAtScoring: id, flags: [], ...overrides,
  };
}

function tree(items: MonthlyTreeSnapshot['items'] = [], overrides?: Partial<MonthlyTreeSnapshot>): TreeLoad {
  return {
    cached: false,
    loadedAt: 1,
    snapshot: {
      month, asOfDate: '2026-11-30', seed: '7', rulesVersion: 1, revision: '1', partial: false,
      unknownMonthCount: 0, totalCredit: 900, creditOverflow: false, streak: null, streakIncomplete: false,
      nextCursor: null, snapshotToken: 'month-token', totalSessions: items.reduce((count, work) => count + work.sessions.length, 0),
      materialized: true, creditedByType: [], validCount: 0, cancelledCount: 0, pendingCount: 0, branchCount: 0,
      clusters: [], items, ...overrides,
    },
  };
}

beforeEach(() => {
  jest.resetAllMocks();
  mockUser = 'user-a';
  mockParams = { month };
  mockRouter.canGoBack.mockReturnValue(true);
});

test('shows the exact Garden month, date groups, truthful quality, and routes back to the existing Garden', async () => {
  peek.mockReturnValue(tree([{
    id: 'work', title: 'Tên hiện tại',
    sessions: [
      session('Hôm trước', '2026-11-02', { qualityScore: 0 }),
      session('Đang chờ', '2026-11-21', { placement: 'pending' }),
      session('Đã hủy phiên này', '2026-11-21', { status: 'cancelled', qualityScore: null }),
      session('Chưa rõ', '', { status: 'unknown', qualityScore: null, workItemTitleAtScoring: null }),
    ],
  }]));
  render(<GardenSessions />);
  expect(await screen.findByText('Tháng 11 · 2026 · 4 phiên')).toBeTruthy();
  expect(screen.getAllByRole('header').map(node => node.props.children)).toEqual(
    expect.arrayContaining(['Phiên tập trung', '21 tháng 11', '02 tháng 11', 'Chưa rõ ngày']),
  );
  const rows = screen.getAllByTestId(/^garden-lookup-session-/);
  expect(rows.map(row => row.props.testID)).toEqual([
    'garden-lookup-session-Đang chờ', 'garden-lookup-session-Đã hủy phiên này',
    'garden-lookup-session-Hôm trước', 'garden-lookup-session-Chưa rõ',
  ]);
  expect(screen.getByText('Chờ gắn nhánh · Chất lượng 82%')).toBeTruthy();
  expect(screen.getByText('Đã hủy')).toBeTruthy();
  fireEvent.press(screen.getByTestId('garden-lookup-session-Hôm trước'));
  expect(screen.getByText('Chất lượng: 0%')).toBeTruthy();
  expect(fetchTree).not.toHaveBeenCalled();
  expect(peek).toHaveBeenCalledWith('user-a', month);
  fireEvent.press(screen.getByRole('button', { name: 'Về Vườn' }));
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});

test('direct entry fetches the requested month and can return without history', async () => {
  mockRouter.canGoBack.mockReturnValue(false);
  fetchTree.mockResolvedValue(tree());
  render(<GardenSessions />);
  expect(await screen.findByText('Tháng này chưa có phiên tập trung')).toBeTruthy();
  expect(fetchTree).toHaveBeenCalledWith('user-a', month, expect.any(AbortSignal));
  expect(peek).not.toHaveBeenCalled();
  fireEvent.press(screen.getByRole('button', { name: 'Về Vườn' }));
  expect(mockRouter.replace).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/(tabs)/garden', params: { month } }));
});

test.each([{ month: '2026-00' }, { month: [month, '2026-12'] }, { month, placement: 'branch' }, { month, clusterId: 'g', sessionIds: '["s"]' }])(
  'rejects invalid or ambiguous route input without fetching data (%j)',
  async params => {
    mockParams = params;
    render(<GardenSessions />);
    expect(screen.getByRole('alert')).toHaveTextContent('Đường dẫn phiên không hợp lệ.');
    expect(fetchTree).not.toHaveBeenCalled();
  },
);

test('scope for a work item includes waiting and unknown when placement is absent', async () => {
  mockParams = { month, workItemId: 'work' };
  peek.mockReturnValue(tree([
    { id: 'work', title: 'Việc A', sessions: [
      session('pending', '2026-11-14', { placement: 'pending' }),
      session('unknown', '2026-11-14', { status: 'unknown', placement: 'unknown', qualityScore: null }),
    ] },
    { id: 'another', title: 'Việc B', sessions: [session('other', '2026-11-14')] },
  ]));
  render(<GardenSessions />);
  expect(await screen.findByText('Việc A')).toBeTruthy();
  expect(screen.getByTestId('garden-lookup-session-pending')).toBeTruthy();
  expect(screen.getByTestId('garden-lookup-session-unknown')).toBeTruthy();
  expect(screen.queryByTestId('garden-lookup-session-other')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Xem toàn bộ phiên' }));
  expect(screen.getByTestId('garden-lookup-session-other')).toBeTruthy();
});

test('uses the cluster token for both page directions and retries the same cursor', async () => {
  mockParams = { month, clusterId: 'cluster' };
  const overrides: Partial<MonthlyTreeSnapshot> = {
    totalSessions: 120,
    clusters: [{ id: 'cluster', status: 'valid', placement: 'branch', count: 45 }],
  };
  peek.mockReturnValue(tree([], overrides));
  const pageOne = tree([{ id: 'work', title: 'Việc A', sessions: [session('first', '2026-11-02')] }], { ...overrides, nextCursor: 'next' });
  const pageTwo = tree([{ id: 'work', title: 'Việc A', sessions: [session('second', '2026-11-03')] }], overrides);
  fetchTree.mockResolvedValueOnce(pageOne).mockRejectedValueOnce(new Error('Network')).mockResolvedValueOnce(pageTwo).mockResolvedValueOnce(pageOne);
  render(<GardenSessions />);
  expect(await screen.findByText('first')).toBeTruthy();
  expect(fetchTree).toHaveBeenLastCalledWith('user-a', month, expect.any(AbortSignal), null, { id: 'cluster', token: 'month-token' });
  fireEvent.press(screen.getByRole('button', { name: 'Trang phiên tiếp theo' }));
  expect(await screen.findByText('Không tải được trang phiên.')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));
  expect(await screen.findByText('second')).toBeTruthy();
  expect(fetchTree).toHaveBeenLastCalledWith('user-a', month, expect.any(AbortSignal), 'next', { id: 'cluster', token: 'month-token' });
  fireEvent.press(screen.getByRole('button', { name: 'Trang phiên trước' }));
  expect(await screen.findByText('first')).toBeTruthy();
  expect(fetchTree).toHaveBeenLastCalledWith('user-a', month, expect.any(AbortSignal), null, { id: 'cluster', token: 'month-token' });
});

test('does not display a changed page revision and restarts at the first page', async () => {
  peek.mockReturnValue(tree([{ id: 'work', title: 'Việc', sessions: [session('old', '2026-11-02')] }], { nextCursor: 'next', totalSessions: 2 }));
  fetchTree.mockResolvedValueOnce(tree([{ id: 'work', title: 'Việc', sessions: [session('mismatched', '2026-11-04')] }], { revision: '2', totalSessions: 2 }));
  fetchTree.mockResolvedValueOnce(tree([{ id: 'work', title: 'Việc', sessions: [session('fresh', '2026-11-03')] }], { revision: '2' }));
  render(<GardenSessions />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trang phiên tiếp theo' }));
  expect(await screen.findByText('fresh')).toBeTruthy();
  expect(screen.queryByText('mismatched')).toBeNull();
  expect(screen.getByText('Dữ liệu tháng đã thay đổi. Đã tải lại từ đầu.')).toBeTruthy();
  expect(clearMonthlyTreeCache).toHaveBeenCalled();
  expect(fetchTree).toHaveBeenLastCalledWith('user-a', month, expect.any(AbortSignal));
});

test('revoked access clears the visible snapshot and cache', async () => {
  peek.mockReturnValue(tree([{ id: 'work', title: 'Việc', sessions: [session('private', '2026-11-02')] }], { nextCursor: 'next', totalSessions: 2 }));
  fetchTree.mockRejectedValueOnce({ response: { status: 403 } });
  render(<GardenSessions />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trang phiên tiếp theo' }));
  expect(await screen.findByText('Không thể truy cập các phiên của tháng này.')).toBeTruthy();
  expect(screen.queryByText('private')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Trang phiên trước' })).toBeNull();
  expect(clearMonthlyTreeCache).toHaveBeenCalled();
});

test('aborts a previous account request and disregards its late response', async () => {
  let resolveOld: (value: TreeLoad) => void = () => {};
  fetchTree.mockReturnValueOnce(new Promise(resolve => { resolveOld = resolve; })).mockResolvedValueOnce(
    tree([{ id: 'work-b', title: 'Việc B', sessions: [session('account-b', '2026-11-02')] }]),
  );
  const view = render(<GardenSessions />);
  await waitFor(() => expect(fetchTree).toHaveBeenCalledTimes(1));
  const signal = fetchTree.mock.calls[0][2];
  mockUser = 'user-b';
  view.rerender(<GardenSessions />);
  expect(await screen.findByText('account-b')).toBeTruthy();
  resolveOld(tree([{ id: 'work-a', title: 'Việc A', sessions: [session('account-a', '2026-11-02')] }]));
  expect(signal?.aborted).toBe(true);
  expect(screen.queryByText('account-a')).toBeNull();
});


test.each(['branch', 'pending'] as const)('filters a reopened work item to its selected %s placement', async placement => {
  mockParams = { month, workItemId: 'work', placement };
  peek.mockReturnValue(tree([
    { id: 'work', title: 'Việc mở lại', sessions: [
      session('branch', '2026-11-20'),
      session('pending', '2026-11-21', { placement: 'pending' }),
    ] },
  ]));
  render(<GardenSessions />);
  expect(await screen.findByTestId('garden-lookup-session-' + placement)).toBeTruthy();
  expect(screen.queryByTestId('garden-lookup-session-' + (placement === 'branch' ? 'pending' : 'branch'))).toBeNull();
});

test('a session leaf opens only its own historical detail', async () => {
  mockParams = { month, sessionIds: '["leaf"]' };
  peek.mockReturnValue(tree([{
    id: 'work', title: 'Tên hiện tại',
    sessions: [
      session('leaf', '2026-11-23', { taskType: null, workItemTitleAtScoring: 'Tên cũ', creditedSeconds: 0 }),
      session('other', '2026-11-23'),
    ],
  }]));
  render(<GardenSessions />);
  expect(await screen.findByText('Tên cũ')).toBeTruthy();
  expect(screen.getByText('Loại lúc chấm: Chưa có dữ liệu')).toBeTruthy();
  expect(screen.getByText('Chưa có thời gian được cộng.')).toBeTruthy();
  expect(screen.queryByText('Tên hiện tại')).toBeNull();
  expect(screen.queryByTestId('garden-lookup-session-other')).toBeNull();
});

test('reveals later aggregate clusters and disregards a late response after clearing cluster scope', async () => {
  const latestCluster = 'cluster-9';
  const clusters: MonthlyTreeSnapshot['clusters'] = Array.from({ length: 9 }, (_, index) => ({ id: 'cluster-' + (index + 1), status: 'valid', placement: 'branch', count: index + 1 }));
  const overrides = { totalSessions: 120, clusters };
  peek.mockReturnValue(tree([{ id: 'work', title: 'Việc', sessions: [session('base', '2026-11-01')] }], overrides));
  let resolveCluster: (data: TreeLoad) => void = () => {};
  fetchTree.mockReturnValueOnce(new Promise(resolve => { resolveCluster = resolve; }));
  render(<GardenSessions />);
  fireEvent.press(await screen.findByRole('button', { name: 'Xem cụm phiên' }));
  expect(screen.queryByRole('button', { name: '9 phiên · Hợp lệ · Đã gắn nhánh' })).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Nhóm cụm tiếp theo' }));
  fireEvent.press(screen.getByRole('button', { name: '9 phiên · Hợp lệ · Đã gắn nhánh' }));
  await waitFor(() => expect(fetchTree).toHaveBeenCalledWith('user-a', month, expect.any(AbortSignal), null, { id: latestCluster, token: 'month-token' }));
  fireEvent.press(screen.getByRole('button', { name: 'Xem toàn bộ phiên' }));
  const signal = fetchTree.mock.calls[0][2];
  expect(signal?.aborted).toBe(true);
  resolveCluster(tree([{ id: 'other', title: 'Việc khác', sessions: [session('stale-cluster', '2026-11-30')] }], overrides));
  expect(await screen.findByText('base')).toBeTruthy();
  expect(screen.queryByText('stale-cluster')).toBeNull();
});

test('returns to the previous page after the requested next page fails', async () => {
  peek.mockReturnValue(tree([{ id: 'work', title: 'Việc A', sessions: [session('first', '2026-11-02')] }], { nextCursor: 'next', totalSessions: 2 }));
  fetchTree.mockRejectedValueOnce(new Error('offline'));
  render(<GardenSessions />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trang phiên tiếp theo' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được trang phiên.');
  fireEvent.press(screen.getByRole('button', { name: 'Trang phiên trước' }));
  expect(await screen.findByText('first')).toBeTruthy();
  expect(fetchTree).toHaveBeenCalledTimes(1);
});

test('going to the previous page aborts the in-flight next page', async () => {
  let resolveNext: (value: TreeLoad) => void = () => {};
  peek.mockReturnValue(tree([{ id: 'work', title: 'Việc A', sessions: [session('first', '2026-11-02')] }], { nextCursor: 'next', totalSessions: 2 }));
  fetchTree.mockReturnValueOnce(new Promise(resolve => { resolveNext = resolve; }));
  render(<GardenSessions />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trang phiên tiếp theo' }));
  expect(await screen.findByText('Đang tải phiên…')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Trang phiên trước' }));
  expect(fetchTree.mock.calls[0][2]?.aborted).toBe(true);
  resolveNext(tree([{ id: 'work', title: 'Việc A', sessions: [session('late', '2026-11-03')] }], { totalSessions: 2 }));
  expect(await screen.findByText('first')).toBeTruthy();
  expect(screen.queryByText('late')).toBeNull();
});

test('returns to an already loaded cluster page without making an offline request', async () => {
  mockParams = { month, clusterId: 'cluster' };
  const overrides: Partial<MonthlyTreeSnapshot> = { totalSessions: 120, clusters: [{ id: 'cluster', status: 'valid', placement: 'branch', count: 40 }] };
  peek.mockReturnValue(tree([], overrides));
  fetchTree.mockResolvedValueOnce(tree([
    { id: 'work', title: 'Việc A', sessions: [session('cached-cluster-page', '2026-11-02')] },
  ], { ...overrides, nextCursor: 'next' })).mockRejectedValue(new Error('offline'));
  render(<GardenSessions />);
  expect(await screen.findByText('cached-cluster-page')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Trang phiên tiếp theo' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được trang phiên.');
  fireEvent.press(screen.getByRole('button', { name: 'Trang phiên trước' }));
  expect(await screen.findByText('cached-cluster-page')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(fetchTree).toHaveBeenCalledTimes(2);
});
