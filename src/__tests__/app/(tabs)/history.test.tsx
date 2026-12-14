/* eslint-disable @typescript-eslint/no-require-imports */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Native from 'react-native';

import HistoryScreen from '@/app/(tabs)/history';
import type { SessionHistoryItem, WeeklyStats } from '@/core/api/types';
import { getWeeklyStats, listSessionHistory } from '@/services/session-history-service';
import { AppThemeProvider } from '@/theme/theme-context';
import { lightColors } from '@/theme/tokens';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (callback: () => void | (() => void)) => {
    const React = require('react') as typeof import('react');
    React.useEffect(() => callback(), [callback]);
  },
}));

jest.mock('@/context/auth-context', () => ({
  useAuth: () => ({
    status: 'signedIn',
    profile: { id: 'u1', displayName: 'Gia Huy', timeZoneId: 'Asia/Ho_Chi_Minh' },
  }),
}));

jest.mock('@/services/session-history-service', () => ({
  getWeeklyStats: jest.fn(),
  listSessionHistory: jest.fn(),
}));

const getWeeklyStatsMock = getWeeklyStats as jest.MockedFunction<typeof getWeeklyStats>;
const listSessionHistoryMock = listSessionHistory as jest.MockedFunction<typeof listSessionHistory>;

function makeStats(overrides: Partial<WeeklyStats> = {}): WeeklyStats {
  return {
    weekStart: '2026-12-07',
    creditedSeconds: 15600,
    partial: false,
    unknownDateCount: 0,
    days: [
      { date: '2026-12-07', creditedSeconds: 1800, partial: false },
      { date: '2026-12-08', creditedSeconds: 2700, partial: false },
      { date: '2026-12-09', creditedSeconds: 2400, partial: false },
      { date: '2026-12-10', creditedSeconds: 2100, partial: false },
      { date: '2026-12-11', creditedSeconds: 2400, partial: false },
      { date: '2026-12-12', creditedSeconds: 4200, partial: false },
      { date: '2026-12-13', creditedSeconds: 0, partial: false },
    ],
    byTaskType: [
      { taskType: 'Coding', creditedSeconds: 7200 },
      { taskType: 'Debugging', creditedSeconds: 4200 },
    ],
    byProject: [
      { projectName: 'Focus_BE', creditedSeconds: 10800 },
      { projectName: 'Focus_FE', creditedSeconds: 4800 },
    ],
    ...overrides,
  };
}

function makeItem(overrides: Partial<SessionHistoryItem> = {}): SessionHistoryItem {
  return {
    sessionId: 's1',
    workItemId: 'w1',
    workItemTitleAtScoring: 'Sửa lỗi timeout kết nối',
    projectNameAtScoring: 'Focus_BE',
    taskTypeAtScoring: 'Debugging',
    status: 'Completed',
    serverStartTime: '2026-12-12T07:00:00.000Z',
    serverEndTime: '2026-12-12T07:50:00.000Z',
    plannedSeconds: 3000,
    grossSeconds: 3000,
    effectiveSeconds: 2760,
    creditedSeconds: 2760,
    scoringLocalDate: '2026-12-12',
    notes: { quickNote: null, done: null, nextAction: null, version: 0, contextVersion: 0 },
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => jest.restoreAllMocks());

test('renders real weekly stats and session history using device palette without sample badge', async () => {
  jest.spyOn(Native, 'useColorScheme').mockReturnValue('light');
  getWeeklyStatsMock.mockResolvedValue(makeStats());
  listSessionHistoryMock.mockResolvedValue({
    items: [makeItem()],
    nextCursor: null,
    unknownDateCount: 0,
  });

  render(
    <AppThemeProvider mode="system">
      <HistoryScreen />
    </AppThemeProvider>
  );

  expect(await screen.findByText('4g 20p')).toHaveStyle({ color: lightColors.text });
  expect(screen.getByText('Sửa lỗi timeout kết nối')).toHaveStyle({ color: lightColors.text });
  expect(screen.getByText('46p')).toHaveStyle({ color: lightColors.text });
  expect(screen.getByText('50 phút')).toHaveStyle({ color: lightColors.muted });
  expect(screen.getByText('Lập trình')).toBeTruthy();
  expect(screen.getAllByText('Focus_BE').length).toBeGreaterThan(0);
  expect(screen.queryByText('Dữ liệu mẫu')).toBeNull();

  fireEvent.press(screen.getByTestId('history-session-s1'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/session/[id]', params: { id: 's1' } });
});

test('switches week and requests shifted weekStart from getWeeklyStats', async () => {
  getWeeklyStatsMock.mockResolvedValue(makeStats());
  listSessionHistoryMock.mockResolvedValue({ items: [], nextCursor: null, unknownDateCount: 0 });

  render(<HistoryScreen />);
  await screen.findByTestId('stats-weekly-total');

  const initialWeek = getWeeklyStatsMock.mock.calls[0][0];
  fireEvent.press(screen.getByRole('button', { name: 'Tuần trước' }));

  await waitFor(() => expect(getWeeklyStatsMock).toHaveBeenCalledTimes(2));
  const prevWeek = getWeeklyStatsMock.mock.calls[1][0];
  expect(prevWeek).not.toBe(initialWeek);
});

test('preserves null vs zero credits, retries errors, and loads more history', async () => {
  getWeeklyStatsMock
    .mockRejectedValueOnce(new Error('Network down'))
    .mockResolvedValueOnce(
      makeStats({
        creditedSeconds: null,
        partial: true,
        unknownDateCount: 2,
        days: [{ date: '2026-12-07', creditedSeconds: 0, partial: false }],
        byTaskType: [],
        byProject: [],
      })
    );
  listSessionHistoryMock
    .mockResolvedValueOnce({
      items: [makeItem({ sessionId: 's1', creditedSeconds: null, status: 'Cancelled' })],
      nextCursor: 'cursor-2',
      unknownDateCount: 0,
    })
    .mockResolvedValueOnce({
      items: [makeItem({ sessionId: 's2', workItemTitleAtScoring: 'Viết test unit' })],
      nextCursor: null,
      unknownDateCount: 0,
    });

  render(<HistoryScreen />);

  fireEvent.press(await screen.findByTestId('stats-retry'));
  expect(await screen.findByTestId('stats-weekly-total')).toHaveTextContent('Chưa đủ dữ liệu');
  expect(screen.getByText(/2 phiên chưa xác định được ngày chấm/)).toBeTruthy();
  expect(screen.getByText('—')).toBeTruthy();

  fireEvent.press(screen.getByTestId('history-load-more'));
  expect(await screen.findByText('Viết test unit')).toBeTruthy();
});

test('filters session history by selected day and clears back to full week', async () => {
  getWeeklyStatsMock.mockResolvedValue(makeStats());
  listSessionHistoryMock.mockResolvedValue({
    items: [makeItem()],
    nextCursor: null,
    unknownDateCount: 0,
  });

  render(<HistoryScreen />);
  await screen.findByTestId('stats-weekly-total');
  expect(listSessionHistoryMock).toHaveBeenCalledWith(
    expect.objectContaining({ from: expect.any(String), to: expect.any(String), pageSize: 20 }),
    expect.any(Object)
  );

  fireEvent.press(screen.getByRole('button', { name: /2026-12-08:/ }));
  await waitFor(() =>
    expect(listSessionHistoryMock).toHaveBeenCalledWith(
      { from: '2026-12-08', to: '2026-12-08', pageSize: 20 },
      expect.any(Object)
    )
  );
  expect(screen.getByText('Phiên ngày 08/12/2026')).toBeTruthy();

  fireEvent.press(screen.getByTestId('history-clear-day'));
  expect(screen.getByText('Phiên trong tuần')).toBeTruthy();
});
