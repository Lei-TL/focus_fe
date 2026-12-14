/* eslint-disable @typescript-eslint/no-require-imports */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Native from 'react-native';

import FocusScreen from '@/app/(tabs)/focus';
import type { WorkItemDetail } from '@/core/api/types';
import type { SessionContextValue } from '@/context/session-context';
import type { SessionEventsEvidence } from '@/hooks/use-session-events';
import { useWorkItems } from '@/hooks/use-work-items';
import { SessionClientError } from '@/services/session-error';
import { getWorkItemDetail } from '@/services/work-items-service';
import { AppThemeProvider } from '@/theme/theme-context';
import { lightColors } from '@/theme/tokens';
import {
  alertsSupported,
  readSessionAlertDecision,
  recordSessionAlertDeclined,
  requestSessionAlertPermission,
} from '@/services/session-alerts';

let mockSession: SessionContextValue;
let mockFocusCallback: (() => void | (() => void)) | null = null;
const mockPush = jest.fn();
const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => {
    mockFocusCallback = callback;
  },
  useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
}));

jest.mock('@/context/session-context', () => ({
  useSession: () => mockSession,
  useSessionClock: () => Date.now(),
}));

jest.mock('@/components/focus/ActiveGrowthTree', () => ({ __esModule: true, default: ({ sessionId, progress }: { sessionId: string; progress: number }) => require('react').createElement(require('react-native').Text, { testID: 'growth-input' }, `${sessionId}:${progress}`) }));

jest.mock('@/context/auth-context', () => ({
  useAuth: () => ({ profile: { id: 'a', defaultSessionMinutes: 50 } }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
  },
}));

// The prompt only drives the alerts service; these mocks make the once-per-install
// read and the recorded answer observable without the native module.
jest.mock('@/services/session-alerts', () => ({
  alertsSupported: jest.fn(() => true),
  readSessionAlertDecision: jest.fn(),
  recordSessionAlertDeclined: jest.fn(),
  requestSessionAlertPermission: jest.fn(),
}));

jest.mock('@/hooks/use-work-items', () => ({
  useWorkItems: jest.fn(),
}));
jest.mock('@/services/work-items-service', () => ({ getWorkItemDetail: jest.fn() }));

const useWorkItemsMock = useWorkItems as jest.MockedFunction<typeof useWorkItems>;
const alertsSupportedMock = alertsSupported as jest.Mock;
const readDecisionMock = readSessionAlertDecision as jest.Mock;
const recordDeclinedMock = recordSessionAlertDeclined as jest.Mock;
const requestPermissionMock = requestSessionAlertPermission as jest.Mock;

function item(overrides: Partial<WorkItemDetail> = {}): WorkItemDetail {
  return {
    id: 'w1',
    title: 'Học React Native',
    description: null,
    type: 'Coding',
    complexity: 'M',
    deadline: null,
    status: 'Open',
    userEstimateMinutes: null,
    closedAt: null,
    contextVersion: 0,
    devContext: null,
    createdAt: '2026-10-19T03:00:00.000Z',
    updatedAt: '2026-10-19T03:00:00.000Z',
    ...overrides,
  };
}

function mockWorkItems(overrides: Partial<ReturnType<typeof useWorkItems>> = {}) {
  useWorkItemsMock.mockReturnValue({
    items: [item()],
    totalCount: 1,
    filters: { status: 'Open', type: null },
    setFilters: jest.fn(),
    loading: false,
    refreshing: false,
    loadingMore: false,
    error: null,
    hasMore: false,
    reload: jest.fn(),
    refresh: jest.fn(),
    loadMore: jest.fn(),
    ...overrides,
  });
}

function eventsValue(overrides: Partial<SessionEventsEvidence> = {}): SessionEventsEvidence {
  return {
    sent: 0,
    pending: 0,
    failed: 0,
    duplicate: 0,
    lastError: null,
    stoppedReason: null,
    appState: 'active',
    ...overrides,
  };
}

function sessionValue(overrides: Partial<SessionContextValue> = {}): SessionContextValue {
  mockSession = {
    state: { kind: 'idle' },
    isStarting: false,
    isEnding: false,
    pauseState: { isPaused: false, pausedAtMs: null, accumulatedPausedMs: 0 },
    events: eventsValue(),
    recovery: { status: 'idle', message: null },
    checkedOnce: true,
    latestSessionByWorkItem: {},
    start: jest.fn(),
    end: jest.fn(),
    pause: jest.fn(),
    resumePause: jest.fn(),
    resume: jest.fn(),
    checkCurrent: jest.fn(),
    dismissResult: jest.fn(),
    ...overrides,
  };
  return mockSession;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockFocusCallback = null;
  mockWorkItems();
  sessionValue();
});

afterEach(() => {
  jest.restoreAllMocks();
});

const activeSession = {
  sessionId: 's1',
  workItemId: 'w1',
  workItemTitle: 'Học React Native',
  serverStartTime: '2026-10-20T01:00:00.000Z',
  plannedSeconds: 900,
  clockOffsetMs: 0,
};

describe('FocusScreen', () => {
  test('shows temporary tree progress alongside the session timer', () => {
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse(activeSession.serverStartTime) + 450_000);
    sessionValue({ state: { kind: 'active', session: activeSession } });
    render(<FocusScreen />);
    expect(screen.getByTestId('session-progress-tree')).toHaveAccessibilityValue({ min: 0, max: 100, now: 50 });
    expect(screen.getByTestId('session-timer')).toHaveTextContent('07:30');
    expect(screen.getByText(/minh họa tạm/i)).toBeTruthy();
    expect(screen.getByTestId('growth-input')).toHaveTextContent('s1:0.5');
  });

  test('passes server anchored overtime as full progress without ending the session', () => {
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse(activeSession.serverStartTime) + 1_000_000);
    const context = sessionValue({ state: { kind: 'active', session: activeSession } });
    render(<FocusScreen />);
    expect(screen.getByTestId('growth-input')).toHaveTextContent('s1:1');
    expect(screen.getByTestId('session-complete')).toBeTruthy();
    expect(context.end).not.toHaveBeenCalled();
  });

  test.each([0, -1, NaN, Infinity, 0.5])('keeps the illustration at its base for invalid duration %s', (plannedSeconds) => {
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse(activeSession.serverStartTime) + 1000);
    const context = sessionValue({ state: { kind: 'active', session: { ...activeSession, plannedSeconds } } });
    render(<FocusScreen />);
    expect(screen.getByTestId('growth-input')).toHaveTextContent('s1:0');
    expect(screen.getByTestId('session-progress-tree')).toHaveAccessibilityValue({ min: 0, max: 100, now: 0 });
    expect(screen.getByLabelText(/chưa có thời lượng dự kiến hợp lệ/i)).toBeTruthy();
    expect(screen.getByTestId('session-timer')).toHaveTextContent('00:01');
    expect(screen.getByTestId('session-elapsed')).toHaveTextContent('Mục tiêu --:--');
    expect(screen.queryByTestId('session-overtime')).toBeNull();
    expect(screen.getByTestId('session-complete')).toBeTruthy();
    expect(screen.getByTestId('session-cancel')).toBeTruthy();
    expect(context.end).not.toHaveBeenCalled();
  });

  test('offers the first open item without needing to navigate through the picker', () => {
    mockWorkItems({ items: [item({ id: 'closed', status: 'Done', title: 'Đã xong' }), item()] });
    render(<FocusScreen />);

    expect(screen.getByRole('button', { name: 'Đổi công việc, Học React Native, Lập trình' })).toBeEnabled();
    expect(screen.getByTestId('session-start')).toBeEnabled();
    fireEvent.press(screen.getByTestId('focus-select-item'));
    expect(screen.queryByText('Đã xong')).toBeNull();
    expect(screen.getByTestId('focus-item-w1')).toBeChecked();
  });

  test('offers creation instead of a start when no work item is open', () => {
    mockWorkItems({ items: [], totalCount: 0 });
    render(<FocusScreen />);

    expect(screen.getByTestId('focus-items-empty')).toBeTruthy();
    expect(screen.queryByTestId('session-start')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Tạo công việc' }));
    expect(mockPush).toHaveBeenCalledWith('/tasks/new');
  });

  test('shows elapsed time from the server anchor and collapses to Workspace without ending', () => {
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse(activeSession.serverStartTime) + 1_908_000);
    sessionValue({
      state: {
        kind: 'active',
        session: { ...activeSession, plannedSeconds: 3000, clockOffsetMs: 30_000 },
      },
    });

    render(<FocusScreen />);

    expect(screen.getByTestId('session-timer')).toHaveTextContent('32:18');
    expect(screen.getByTestId('session-elapsed')).toHaveTextContent('Mục tiêu 50 phút');
    expect(screen.getByTestId('session-active-title')).toHaveTextContent('Học React Native');
    expect(screen.getByTestId('session-complete')).toBeTruthy();
    expect(screen.getByTestId('session-cancel')).toBeTruthy();
    fireEvent.press(screen.getByTestId('session-collapse'));
    expect(mockNavigate).toHaveBeenCalledWith('/(tabs)/tasks');
    expect(mockSession.start).not.toHaveBeenCalled();
    expect(mockSession.end).not.toHaveBeenCalled();
  });

  test('shows 50:00 then 50:01 without auto-ending at the target', () => {
    const start = Date.parse(activeSession.serverStartTime);
    const now = jest.spyOn(Date, 'now').mockReturnValue(start + 3_000_000);
    sessionValue({ state: { kind: 'active', session: { ...activeSession, plannedSeconds: 3000 } } });
    const view = render(<FocusScreen />);
    expect(screen.getByTestId('session-timer')).toHaveTextContent(/^50:00$/);
    expect(screen.getByTestId('session-elapsed')).toHaveTextContent('Đã đủ 50 phút');
    expect(screen.queryByTestId('session-overtime')).toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 100 });
    now.mockReturnValue(start + 3_001_000);
    view.rerender(<FocusScreen />);
    expect(screen.getByTestId('session-timer')).toHaveTextContent(/^50:01$/);
    expect(screen.getByTestId('session-overtime')).toHaveTextContent(/^Đã quá mục tiêu 00:01\./);
    expect(mockSession.end).not.toHaveBeenCalled();
  });

  test('shows the persisted gross duration', () => {
    sessionValue({
      state: {
        kind: 'result',
        result: {
          sessionId: 's1',
          workItemId: 'w1',
          workItemTitle: 'Học React Native',
          status: 'Cancelled',
          grossSeconds: 185,
          serverStartTime: '2026-10-20T01:00:00.000Z',
          serverEndTime: '2026-10-20T01:03:05.000Z',
        },
      },
    });

    render(<FocusScreen />);

    expect(screen.getByTestId('session-result-status')).toHaveTextContent('Đã hủy');
    expect(screen.getByTestId('session-result-gross')).toHaveTextContent('03:05');
    expect(screen.queryByTestId('session-result-garden')).toBeNull();
  });

  test('shows persisted scoring on the result screen in the system palette', () => {
    jest.spyOn(Native, 'useColorScheme').mockReturnValue('light');
    sessionValue({ state: { kind: 'result', result: {
      sessionId: 's1', workItemId: 'w1', workItemTitle: 'Việc chính', status: 'Completed',
      grossSeconds: 185, serverStartTime: '2026-10-20T01:00:00Z', serverEndTime: '2026-10-20T01:03:05Z',
      scoringStatus: 'Scored', scoringFlags: [], effectiveSeconds: 125,
      qualityScore: 0.82, creditedSeconds: 0, growthDelta: 0,
    } } });
    render(<AppThemeProvider mode="system"><FocusScreen /></AppThemeProvider>);
    expect(screen.getByTestId('session-result-reward')).toHaveTextContent(
      'Phiên chưa đủ ngưỡng tính điểm lá, nhưng đã được lưu vào lịch sử.'
    );
    expect(screen.getByTestId('scoring-summary-line')).toHaveTextContent('Chất lượng 82% · 00:00 được tính');
    fireEvent.press(screen.getByTestId('scoring-details-toggle'));
    expect(screen.getByTestId('scoring-quality')).toHaveTextContent('82%');
    expect(screen.getByTestId('scoring-quality')).toHaveStyle({ color: lightColors.text });
    expect(screen.getByText('Chất lượng')).toHaveStyle({ color: lightColors.muted });
    expect(screen.getByTestId('scoring-effective')).toHaveTextContent('02:05');
    expect(screen.getByTestId('scoring-credited')).toHaveTextContent('00:00');
  });

  test('opens the running session after a 409 start conflict', async () => {
    const start = jest.fn().mockRejectedValue(
      new SessionClientError({
        code: 'activeSessionExists',
        message: 'Bạn đang có một phiên tập trung chưa kết thúc.',
        sessionId: 's1',
      })
    );
    const resume = jest.fn().mockResolvedValue(undefined);
    sessionValue({ start, resume });

    const view = render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('session-start'));

    const openActive = await screen.findByTestId('session-open-active');
    await act(async () => {
      fireEvent.press(openActive);
    });

    // The panel hands the server id to the provider; it must not start again.
    expect(resume).toHaveBeenCalledWith('s1');
    expect(start).toHaveBeenCalledTimes(1);

    // Once the provider has that session, the tab shows the running clock
    // instead of the start form.
    sessionValue({ state: { kind: 'active', session: activeSession }, resume });
    view.rerender(<FocusScreen />);

    expect(screen.getByTestId('session-active-title')).toHaveTextContent('Học React Native');
    expect(screen.getByTestId('session-timer')).toBeTruthy();
    expect(screen.queryByTestId('session-open-active')).toBeNull();
  });

  test('refreshes the list when the tab is focused again', () => {
    const refresh = jest.fn();
    mockWorkItems({ refresh });

    render(<FocusScreen />);
    // First focus only loads the list (the hook itself already fetched it).
    act(() => {
      mockFocusCallback?.();
    });
    expect(refresh).not.toHaveBeenCalled();

    act(() => {
      mockFocusCallback?.();
    });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test('does not refresh the list while a session is active', () => {
    const refresh = jest.fn();
    mockWorkItems({ refresh });
    sessionValue({ state: { kind: 'active', session: activeSession } });

    render(<FocusScreen />);
    act(() => {
      mockFocusCallback?.();
    });
    act(() => {
      mockFocusCallback?.();
    });

    expect(refresh).not.toHaveBeenCalled();
    expect(useWorkItemsMock).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: false })
    );
  });

  test('refreshes on demand from the list header', () => {
    const refresh = jest.fn();
    mockWorkItems({ refresh });

    render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('focus-select-item'));
    fireEvent.press(screen.getByTestId('focus-items-refresh'));

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  test('drops the previous start error when another work item is selected', async () => {
    const start = jest
      .fn()
      .mockRejectedValue(
        new SessionClientError({ code: 'workItemNotOpen', message: 'Chỉ có thể bắt đầu phiên cho công việc đang mở.' })
      );
    sessionValue({ start });
    mockWorkItems({
      items: [item(), item({ id: 'w2', title: 'Viết báo cáo' })],
      totalCount: 2,
    });

    render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('session-start'));
    expect(await screen.findByTestId('session-start-error')).toBeTruthy();

    expect(screen.getByTestId('session-start')).toBeDisabled();
    fireEvent.press(screen.getByTestId('focus-select-item'));
    fireEvent.press(screen.getByTestId('focus-item-w2'));

    expect(screen.queryByTestId('session-start-error')).toBeNull();
  });

  test('explains a session the server no longer has and offers a way out', () => {
    const dismissResult = jest.fn();
    sessionValue({
      state: {
        kind: 'missing',
        sessionId: 's1',
        workItemTitle: 'Học React Native',
        message: 'Máy chủ không còn phiên này nên ứng dụng đã đóng nó lại.',
      },
      dismissResult,
    });

    render(<FocusScreen />);

    expect(screen.getByTestId('session-missing-message')).toHaveTextContent(
      /không còn phiên/
    );
    fireEvent.press(screen.getByTestId('session-missing-dismiss'));
    expect(dismissResult).toHaveBeenCalledTimes(1);
  });

  test('re-reads the device clock when the app returns to the foreground', () => {
    const nowSpy = jest
      .spyOn(Date, 'now')
      .mockReturnValue(Date.parse('2026-10-20T01:05:00.000Z'));
    sessionValue({ state: { kind: 'active', session: activeSession } });

    const view = render(<FocusScreen />);
    expect(screen.getByTestId('session-timer')).toHaveTextContent('05:00');

    nowSpy.mockReturnValue(Date.parse('2026-10-20T01:10:00.000Z'));
    sessionValue({
      state: { kind: 'active', session: activeSession },
      events: eventsValue({ appState: 'inactive' }),
    });
    view.rerender(<FocusScreen />);
    sessionValue({
      state: { kind: 'active', session: activeSession },
      events: eventsValue({ appState: 'background' }),
    });
    view.rerender(<FocusScreen />);
    sessionValue({
      state: { kind: 'active', session: activeSession },
      events: eventsValue({ appState: 'active' }),
    });
    view.rerender(<FocusScreen />);

    expect(screen.getByTestId('session-timer')).toHaveTextContent('10:00');
    nowSpy.mockRestore();
  });

  test('flags a session that runs past the planned duration without ending it', () => {
    const nowSpy = jest
      .spyOn(Date, 'now')
      .mockReturnValue(Date.parse('2026-10-20T01:20:00.000Z'));
    sessionValue({
      state: {
        kind: 'active',
        session: {
          ...activeSession,
          plannedSeconds: 900,
          clockOffsetMs: 0,
        },
      },
    });

    render(<FocusScreen />);

    expect(screen.getByTestId('session-overtime')).toHaveTextContent(/quá mục tiêu/);
    expect(screen.getByTestId('session-overtime')).toHaveTextContent(/05:00/);
    // The app does not promise the session runs forever: the backend worker
    // closes an abandoned session after the two-hour grace period (Cancelled).
    expect(screen.getByTestId('session-overtime')).toHaveTextContent(
      /Sau tối đa 2 giờ nữa phiên sẽ\s*tự đóng/
    );
    expect(screen.getByTestId('session-overtime')).toHaveTextContent(/đã hủy/);
    expect(screen.getByTestId('session-overtime')).toHaveTextContent(/kết thúc chủ động/);
    expect(screen.queryByText(/Ứng dụng không tự kết thúc/)).toBeNull();
    expect(screen.getByTestId('session-complete')).toBeTruthy();
    expect(mockSession.end).not.toHaveBeenCalled();
    nowSpy.mockRestore();
  });

  test('never auto-ends the session as the clock keeps ticking past the planned time', async () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(Date.parse('2026-10-20T01:20:00.000Z'));
      sessionValue({ state: { kind: 'active', session: activeSession } });

      const view = render(<FocusScreen />);
      expect(screen.getByTestId('session-overtime')).toHaveTextContent(/05:00/);

      await act(async () => {
        await jest.advanceTimersByTimeAsync(120_000);
      });
      view.rerender(<FocusScreen />);

      // The timer kept running (overtime grew) and no end request was fired:
      // ending stays a user decision.
      expect(screen.getByTestId('session-overtime')).toHaveTextContent(/07:00/);
      expect(mockSession.end).not.toHaveBeenCalled();
      expect(screen.getByTestId('session-complete')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  test('re-checks the current session when the tab is focused', () => {
    const checkCurrent = jest.fn();
    sessionValue({ checkCurrent });

    render(<FocusScreen />);
    act(() => {
      mockFocusCallback?.();
    });

    expect(checkCurrent).toHaveBeenCalledTimes(1);
  });

  test('reports a failed current check and retries it on demand', () => {
    jest.spyOn(Native, 'useColorScheme').mockReturnValue('light');
    const checkCurrent = jest.fn();
    sessionValue({
      recovery: { status: 'unavailable', message: 'Không kiểm tra được phiên đang chạy.' },
      checkCurrent,
    });

    render(<AppThemeProvider mode="system"><FocusScreen /></AppThemeProvider>);

    expect(screen.getByTestId('session-recovery-title')).toHaveStyle({ color: lightColors.text });
    expect(screen.getByTestId('session-recovery-message')).toHaveStyle({ color: lightColors.muted });
    expect(screen.getByTestId('session-recovery-title')).toHaveTextContent(
      /Không kiểm tra được phiên/
    );
    // The failed check must not be presented as "no session".
    expect(screen.queryByTestId('focus-items-empty')).toBeNull();

    fireEvent.press(screen.getByTestId('session-recovery-retry'));
    expect(checkCurrent).toHaveBeenCalledWith({ force: true });
  });

  test('shows the pending check instead of the work item picker on a cold start', () => {
    sessionValue({
      recovery: { status: 'checking', message: null },
      checkedOnce: false,
    });

    render(<FocusScreen />);

    expect(screen.getByTestId('session-checking-message')).toHaveTextContent(
      /Đang kiểm tra phiên/
    );
    // Nothing is claimed about the session yet: no list, no start button.
    expect(screen.queryByTestId('focus-item-w1')).toBeNull();
    expect(screen.queryByTestId('session-start')).toBeNull();
    expect(screen.queryByTestId('focus-items-empty')).toBeNull();
  });

  test('does not offer the picker before the first check even if recovery reads idle', () => {
    sessionValue({
      recovery: { status: 'idle', message: null },
      checkedOnce: false,
    });

    render(<FocusScreen />);

    // A first render that still reads `idle` must not claim "no session".
    expect(screen.getByTestId('session-checking-message')).toHaveTextContent(
      /Đang kiểm tra phiên/
    );
    expect(screen.queryByTestId('focus-item-w1')).toBeNull();
    expect(screen.queryByTestId('session-start')).toBeNull();
  });

  test('keeps the cached work item list while a later re-check runs', () => {
    sessionValue({
      recovery: { status: 'checking', message: null },
      checkedOnce: true,
    });

    render(<FocusScreen />);

    expect(screen.queryByTestId('session-checking-message')).toBeNull();
    expect(screen.getByText('Học React Native')).toBeTruthy();
    expect(screen.getByTestId('session-start')).toBeDisabled();
  });

  test('shows the server conflict without replacing the running session', () => {
    sessionValue({
      state: { kind: 'active', session: activeSession },
      recovery: { status: 'conflict', message: 'Máy chủ đang chạy một phiên khác.' },
    });

    render(<FocusScreen />);

    expect(screen.getByTestId('session-active-title')).toHaveTextContent('Học React Native');
    expect(screen.getByTestId('session-recovery-title')).toHaveTextContent(/chưa đồng bộ/);
  });

  test('links the finished session to the result route and hides active detail clutter', () => {
    sessionValue({ state: { kind: 'active', session: activeSession } });
    const activeView = render(<FocusScreen />);

    expect(screen.queryByTestId('session-active-detail')).toBeNull();
    activeView.unmount();

    mockPush.mockClear();
    sessionValue({
      state: {
        kind: 'result',
        result: {
          sessionId: 's1',
          workItemId: 'w1',
          workItemTitle: 'Học React Native',
          status: 'Completed',
          grossSeconds: 185,
          serverStartTime: '2026-10-20T01:00:00.000Z',
          serverEndTime: '2026-10-20T01:03:05.000Z',
        },
      },
    });
    render(<FocusScreen />);

    fireEvent.press(screen.getByTestId('session-result-detail'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/session/[id]',
      params: { id: 's1' },
    });
    expect(screen.queryByText(/đã thêm một lá/i)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Xem trong Vườn' }));
    expect(mockNavigate).toHaveBeenCalledWith('/(tabs)/garden');
  });

  test('keeps the chosen minutes while changing the work item and starts only that item', async () => {
    mockWorkItems({
      items: [item(), item({ id: 'w2', title: 'Viết báo cáo' })],
      totalCount: 2,
    });

    render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('session-duration'));
    fireEvent.press(screen.getByTestId('session-duration-25'));
    fireEvent.press(screen.getByRole('button', { name: 'Áp dụng' }));
    fireEvent.press(screen.getByTestId('focus-select-item'));
    fireEvent.press(screen.getByTestId('focus-item-w2'));

    expect(screen.queryByTestId('focus-items-sheet')).toBeNull();
    expect(screen.getByText('Viết báo cáo')).toBeTruthy();
    expect(screen.getByTestId('session-duration')).toHaveTextContent('25 phút');
    expect(mockSession.start).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByTestId('session-start')); });
    expect(mockSession.start).toHaveBeenCalledWith({
      workItemId: 'w2', workItemTitle: 'Viết báo cáo', plannedSeconds: 1500,
    });
  });

  test.each(['Open', 'Done'] as const)('rechecks the page two selection after a refresh returns only page one (%s)', async status => {
    const selected = { ...item({ id: 'w21', title: 'Việc 21' }), dependsOnWorkItemIds: [] };
    mockWorkItems({ items: [item(), selected] });
    const view = render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('focus-select-item'));
    fireEvent.press(screen.getByTestId('focus-item-w21'));
    fireEvent.press(screen.getByTestId('session-duration-increase'));

    let resolve!: (value: typeof selected) => void;
    jest.mocked(getWorkItemDetail).mockReturnValueOnce(new Promise(done => { resolve = done; }));
    mockWorkItems({ items: [item()], hasMore: true });
    view.rerender(<FocusScreen />);
    expect(screen.getByTestId('session-start')).toBeDisabled();
    expect(screen.getByTestId('session-duration')).toHaveTextContent('55 phút');
    expect(getWorkItemDetail).toHaveBeenCalledWith('w21', expect.any(AbortSignal));
    await act(async () => { resolve({ ...selected, title: 'Việc 21 mới', status }); });
    if (status === 'Done') {
      expect(screen.getByTestId('session-start')).toBeDisabled();
      expect(mockSession.start).not.toHaveBeenCalled();
      fireEvent.press(screen.getByTestId('focus-select-item'));
      fireEvent.press(screen.getByTestId('focus-item-w1'));
    }
    expect(screen.getByTestId('session-start')).toBeEnabled();
    await act(async () => { fireEvent.press(screen.getByTestId('session-start')); });
    expect(mockSession.start).toHaveBeenCalledWith({
      workItemId: status === 'Open' ? 'w21' : 'w1',
      workItemTitle: status === 'Open' ? 'Việc 21 mới' : item().title,
      plannedSeconds: 3300,
    });
  });

  test('a late detail response cannot overwrite the replacement chosen while rechecking', async () => {
    const selected = { ...item({ id: 'w21', title: 'Việc 21' }), dependsOnWorkItemIds: [] };
    mockWorkItems({ items: [item(), selected] });
    const view = render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('focus-select-item'));
    fireEvent.press(screen.getByTestId('focus-item-w21'));
    let resolve!: (value: typeof selected) => void;
    jest.mocked(getWorkItemDetail).mockReturnValueOnce(new Promise(done => { resolve = done; }));
    mockWorkItems({ items: [item()], hasMore: true });
    view.rerender(<FocusScreen />);
    fireEvent.press(screen.getByTestId('focus-select-item'));
    fireEvent.press(screen.getByTestId('focus-item-w1'));
    expect(jest.mocked(getWorkItemDetail).mock.calls[0][1]?.aborted).toBe(true);
    await act(async () => { resolve(selected); });
    await act(async () => { fireEvent.press(screen.getByTestId('session-start')); });
    expect(mockSession.start).toHaveBeenCalledWith(expect.objectContaining({ workItemId: 'w1' }));
  });

  test('loads more open items and keeps the current selection when dismissing the picker', () => {
    const loadMore = jest.fn();
    mockWorkItems({ hasMore: true, loadMore });
    render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('focus-select-item'));
    fireEvent.press(screen.getByTestId('focus-load-more'));
    expect(loadMore).toHaveBeenCalledTimes(1);
    fireEvent.press(
      screen.getByTestId('focus-items-sheet-backdrop', { includeHiddenElements: true })
    );
    expect(screen.queryByTestId('focus-items-sheet')).toBeNull();
    expect(screen.getByText('Học React Native')).toBeTruthy();
    expect(mockSession.start).not.toHaveBeenCalled();
  });

  test('asks for confirmation before completing or cancelling a session', async () => {
    const end = jest.fn().mockResolvedValue(undefined);
    sessionValue({ state: { kind: 'active', session: activeSession }, end });

    render(<FocusScreen />);

    fireEvent.press(screen.getByTestId('session-complete'));
    expect(screen.getByTestId('session-end-dialog')).toBeTruthy();
    fireEvent.press(screen.getByTestId('session-end-cancel'));
    expect(end).not.toHaveBeenCalled();
    expect(screen.queryByTestId('session-end-dialog')).toBeNull();

    fireEvent.press(screen.getByTestId('session-cancel'));
    fireEvent.press(screen.getByTestId('session-end-confirm'));
    await waitFor(() => expect(end).toHaveBeenCalledWith('Cancelled'));
  });

  test('shows the end failure inside the still-open dialog', async () => {
    const end = jest
      .fn()
      .mockRejectedValue(
        new SessionClientError({ code: 'unknown', message: 'Mất kết nối tới máy chủ.' })
      );
    sessionValue({ state: { kind: 'active', session: activeSession }, end });

    render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('session-complete'));
    await act(async () => {
      fireEvent.press(screen.getByTestId('session-end-confirm'));
      // Let the rejected end promise and its catch settle inside act so the
      // dialog error is committed before waitFor looks for it.
      await Promise.resolve();
    });

    await waitFor(() =>
      expect(screen.getByTestId('session-end-error')).toHaveTextContent('Mất kết nối tới máy chủ.')
    );
    expect(screen.getByTestId('session-end-dialog')).toBeTruthy();

    fireEvent.press(screen.getByTestId('session-end-cancel'));
    expect(screen.queryByTestId('session-end-dialog')).toBeNull();
    expect(screen.getByTestId('session-end-inline-error')).toHaveTextContent(
      'Mất kết nối tới máy chủ.'
    );
  });
});

describe('FocusScreen notification permission prompt', () => {
  const startPayload = {
    workItemId: 'w1',
    workItemTitle: 'Học React Native',
    plannedSeconds: 50 * 60,
  };

  beforeEach(() => {
    alertsSupportedMock.mockReturnValue(true);
    readDecisionMock.mockResolvedValue('undecided');
    recordDeclinedMock.mockResolvedValue(undefined);
    requestPermissionMock.mockResolvedValue(true);
  });

  /** Start a session and let the provider report it running, as on a device. */
  async function startAndShowPrompt(view: ReturnType<typeof render>) {
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() => expect(mockSession.start).toHaveBeenCalledTimes(1));
    sessionValue({
      state: { kind: 'active', session: activeSession },
      start: mockSession.start,
    });
    view.rerender(<FocusScreen />);
    return screen.findByTestId('session-alerts-permission-dialog');
  }

  test('asks once after a successful start and a grant leaves the session untouched', async () => {
    const start = jest.fn().mockResolvedValue(undefined);
    sessionValue({ start });

    const view = render(<FocusScreen />);
    await startAndShowPrompt(view);

    // The session is already running when the prompt appears, and answering it
    // changes nothing about the start.
    expect(start).toHaveBeenCalledWith(startPayload);
    expect(readDecisionMock).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(1);

    // A double tap while the OS prompt is still up must ask the native API once.
    let releasePermission: (granted: boolean) => void = () => undefined;
    requestPermissionMock.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          releasePermission = resolve;
        })
    );
    const confirmButton = screen.getByTestId('session-alerts-permission-confirm');
    fireEvent.press(confirmButton);
    fireEvent.press(confirmButton);
    await act(async () => {
      releasePermission(true);
    });

    expect(requestPermissionMock).toHaveBeenCalledTimes(1);
    expect(recordDeclinedMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('session-alerts-permission-dialog')).toBeNull();
    // Still the same running session, still exactly one start request.
    expect(screen.getByTestId('session-timer')).toBeTruthy();
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith(startPayload);

    // The decision is now recorded, so a further start does not ask again.
    readDecisionMock.mockResolvedValue('granted');
    sessionValue({ start, state: { kind: 'idle' } });
    view.rerender(<FocusScreen />);
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(2));
    sessionValue({ start, state: { kind: 'active', session: activeSession } });
    view.rerender(<FocusScreen />);

    expect(readDecisionMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('session-alerts-permission-dialog')).toBeNull();
    expect(requestPermissionMock).toHaveBeenCalledTimes(1);
  });

  test('records a decline and never re-asks once it is stored', async () => {
    const start = jest.fn().mockResolvedValue(undefined);
    sessionValue({ start });

    const view = render(<FocusScreen />);
    await startAndShowPrompt(view);

    fireEvent.press(screen.getByTestId('session-alerts-permission-cancel'));
    await waitFor(() => expect(recordDeclinedMock).toHaveBeenCalledTimes(1));
    expect(requestPermissionMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('session-alerts-permission-dialog')).toBeNull();
    expect(screen.getByTestId('session-timer')).toBeTruthy();

    readDecisionMock.mockResolvedValue('declined');
    sessionValue({ start, state: { kind: 'idle' } });
    view.rerender(<FocusScreen />);
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(2));
    sessionValue({ start, state: { kind: 'active', session: activeSession } });
    view.rerender(<FocusScreen />);

    expect(screen.queryByTestId('session-alerts-permission-dialog')).toBeNull();
    expect(recordDeclinedMock).toHaveBeenCalledTimes(1);
  });

  test('never shares the screen with the end-session dialog and survives the branch switch', async () => {
    const start = jest.fn().mockResolvedValue(undefined);
    const end = jest.fn().mockResolvedValue(undefined);
    sessionValue({ start, end });

    const view = render(<FocusScreen />);
    await startAndShowPrompt(view);

    // One modal at a time: the explicit end confirmation takes the screen and
    // the unanswered prompt steps aside instead of stacking on top of it.
    fireEvent.press(screen.getByTestId('session-complete'));
    expect(screen.getByTestId('session-end-dialog')).toBeTruthy();
    expect(screen.queryByTestId('session-alerts-permission-dialog')).toBeNull();

    fireEvent.press(screen.getByTestId('session-end-cancel'));
    expect(screen.getByTestId('session-alerts-permission-dialog')).toBeTruthy();

    // The session ends while the prompt is still unanswered: the prompt follows
    // the user into the result branch instead of being dropped with the active
    // view, and the decision stays untouched until it is answered.
    sessionValue({
      start,
      end,
      state: {
        kind: 'result',
        result: {
          sessionId: 's1',
          workItemId: 'w1',
          workItemTitle: 'Học React Native',
          status: 'Completed',
          grossSeconds: 185,
          serverStartTime: '2026-10-20T01:00:00.000Z',
          serverEndTime: '2026-10-20T01:03:05.000Z',
        },
      },
    });
    view.rerender(<FocusScreen />);

    expect(screen.getByTestId('session-alerts-permission-dialog')).toBeTruthy();
    expect(recordDeclinedMock).not.toHaveBeenCalled();
    expect(requestPermissionMock).not.toHaveBeenCalled();
  });

  test('does not ask when the start fails and stays silent on web', async () => {
    const start = jest
      .fn()
      .mockRejectedValue(new SessionClientError({ code: 'network', message: 'Mất kết nối.' }));
    sessionValue({ start });
    alertsSupportedMock.mockReturnValue(false);

    const view = render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));

    expect(readDecisionMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('session-alerts-permission-dialog')).toBeNull();

    // Same session, but on a platform that can present a cue: a failed start
    // still must not open the prompt.
    alertsSupportedMock.mockReturnValue(true);
    sessionValue({ start });
    view.rerender(<FocusScreen />);
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(2));

    expect(readDecisionMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('session-alerts-permission-dialog')).toBeNull();
  });

  test('toggles timer between count-up and countdown and handles pause/resume', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-10-20T01:10:00Z'));
    const pause = jest.fn();
    const resumePause = jest.fn();
    sessionValue({
      state: {
        kind: 'active',
        session: {
          sessionId: 's1',
          workItemId: 'w1',
          workItemTitle: 'Tập trung',
          serverStartTime: '2026-10-20T01:00:00Z',
          plannedSeconds: 1500,
          clockOffsetMs: 0,
        },
      },
      pause,
      resumePause,
    });

    const view = render(<FocusScreen />);
    expect(screen.getByTestId('session-timer')).toHaveTextContent('10:00');
    fireEvent.press(screen.getByTestId('session-timer-toggle'));
    expect(screen.getByTestId('session-timer')).toHaveTextContent('15:00');
    fireEvent.press(screen.getByTestId('session-timer-toggle'));
    expect(screen.getByTestId('session-timer')).toHaveTextContent('10:00');

    fireEvent.press(screen.getByTestId('session-pause'));
    expect(pause).toHaveBeenCalledTimes(1);

    sessionValue({
      state: mockSession.state,
      pauseState: {
        isPaused: true,
        pausedAtMs: Date.parse('2026-10-20T01:09:00Z'),
        accumulatedPausedMs: 0,
      },
      pause,
      resumePause,
    });
    view.rerender(<FocusScreen />);
    expect(screen.getByTestId('session-pause-status')).toHaveTextContent('Đang tạm dừng · còn 04:00');
    expect(screen.getByTestId('session-timer')).toHaveTextContent('09:00');
    fireEvent.press(screen.getByTestId('session-resume'));
    expect(resumePause).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});
