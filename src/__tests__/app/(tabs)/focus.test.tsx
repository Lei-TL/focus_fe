import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import FocusScreen from '@/app/(tabs)/focus';
import type { WorkItemDetail } from '@/core/api/types';
import type { SessionContextValue } from '@/context/session-context';
import type { SessionEventsEvidence } from '@/hooks/use-session-events';
import { useWorkItems } from '@/hooks/use-work-items';
import { SessionClientError } from '@/services/session-error';
import {
  alertsSupported,
  readSessionAlertDecision,
  recordSessionAlertDeclined,
  requestSessionAlertPermission,
} from '@/services/session-alerts';

let mockSession: SessionContextValue;
let mockFocusCallback: (() => void | (() => void)) | null = null;
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => {
    mockFocusCallback = callback;
  },
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('@/context/session-context', () => ({
  useSession: () => mockSession,
}));

jest.mock('@/context/auth-context', () => ({
  useAuth: () => ({ profile: { defaultSessionMinutes: 50 } }),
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
    events: eventsValue(),
    recovery: { status: 'idle', message: null },
    checkedOnce: true,
    latestSessionByWorkItem: {},
    start: jest.fn(),
    end: jest.fn(),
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
  test('lists open work items and lets the user pick one to start', () => {
    render(<FocusScreen />);

    fireEvent.press(screen.getByTestId('focus-item-w1'));

    expect(screen.getAllByText('Học React Native').length).toBeGreaterThan(0);
    expect(screen.getByTestId('session-start')).toBeTruthy();
  });

  test('shows an empty state when no work item is open', () => {
    mockWorkItems({ items: [], totalCount: 0 });

    render(<FocusScreen />);

    expect(screen.getByTestId('focus-items-empty')).toBeTruthy();
  });

  test('counts down from the server start time', () => {
    const now = Date.parse('2026-10-20T01:05:00.000Z');
    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(now);
    sessionValue({
      state: {
        kind: 'active',
        session: {
          sessionId: 's1',
          workItemId: 'w1',
          workItemTitle: 'Học React Native',
          serverStartTime: '2026-10-20T01:00:00.000Z',
          plannedSeconds: 900,
          clockOffsetMs: 0,
        },
      },
    });

    render(<FocusScreen />);

    expect(screen.getByTestId('session-timer')).toHaveTextContent('10:00');
    expect(screen.getByTestId('session-active-title')).toHaveTextContent('Học React Native');
    expect(screen.getByTestId('session-complete')).toBeTruthy();
    expect(screen.getByTestId('session-cancel')).toBeTruthy();

    nowSpy.mockRestore();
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
    fireEvent.press(screen.getByTestId('focus-item-w1'));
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
    fireEvent.press(screen.getByTestId('focus-item-w1'));
    fireEvent.press(screen.getByTestId('session-start'));
    expect(await screen.findByTestId('session-start-error')).toBeTruthy();

    fireEvent.press(screen.getByTestId('focus-session-close'));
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
    expect(screen.getByTestId('session-timer')).toHaveTextContent('10:00');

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

    expect(screen.getByTestId('session-timer')).toHaveTextContent('05:00');
    nowSpy.mockRestore();
  });

  test('clears the clock interval on unmount', () => {
    jest.useFakeTimers();
    sessionValue({ state: { kind: 'active', session: activeSession } });
    const setSpy = jest.spyOn(globalThis, 'setInterval');
    const clearSpy = jest.spyOn(globalThis, 'clearInterval');

    try {
      const view = render(<FocusScreen />);
      const intervalId = setSpy.mock.results[0]?.value;

      view.unmount();

      expect(intervalId).toBeDefined();
      expect(clearSpy).toHaveBeenCalledWith(intervalId);
    } finally {
      jest.useRealTimers();
    }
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

    expect(screen.getByTestId('session-overtime')).toHaveTextContent(/quá thời gian dự kiến/);
    expect(screen.getByTestId('session-overtime')).toHaveTextContent(/05:00/);
    // The app does not promise the session runs forever: the backend worker
    // closes an abandoned session after the two-hour grace period (Cancelled).
    expect(screen.getByTestId('session-overtime')).toHaveTextContent(
      /Máy chủ sẽ tự kết\s*thúc phiên sau tối đa 2 giờ ân hạn/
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

      render(<FocusScreen />);
      expect(screen.getByTestId('session-overtime')).toHaveTextContent(/05:00/);

      await act(async () => {
        await jest.advanceTimersByTimeAsync(120_000);
      });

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
    const checkCurrent = jest.fn();
    sessionValue({
      recovery: { status: 'unavailable', message: 'Không kiểm tra được phiên đang chạy.' },
      checkCurrent,
    });

    render(<FocusScreen />);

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
    expect(screen.getByTestId('focus-item-w1')).toBeTruthy();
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

  test('links the current and finished session to the result route', () => {
    sessionValue({ state: { kind: 'active', session: activeSession } });
    const activeView = render(<FocusScreen />);

    fireEvent.press(screen.getByTestId('session-active-detail'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/session/[id]',
      params: { id: 's1' },
    });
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
  });

  test('opens the duration setup in a bottom sheet only after a selection', () => {
    mockWorkItems({
      items: [item(), item({ id: 'w2', title: 'Viết báo cáo' })],
      totalCount: 2,
    });

    render(<FocusScreen />);
    expect(screen.queryByTestId('focus-session-panel')).toBeNull();
    expect(screen.queryByTestId('session-start')).toBeNull();

    fireEvent.press(screen.getByTestId('focus-item-w2'));

    const panel = screen.getByTestId('focus-session-panel');
    expect(within(panel).getByText('Viết báo cáo')).toBeTruthy();
    expect(within(panel).getByTestId('session-start')).toBeTruthy();
    expect(screen.getByTestId('focus-item-w2').props.accessibilityState?.selected).toBe(true);

    fireEvent.press(screen.getByTestId('focus-session-close'));

    expect(screen.queryByTestId('focus-session-panel')).toBeNull();
    expect(screen.getByTestId('focus-item-w2').props.accessibilityState?.selected).toBe(false);

    // The sheet is reusable: selecting another item opens it with that item.
    fireEvent.press(screen.getByTestId('focus-item-w1'));
    expect(
      within(screen.getByTestId('focus-session-panel')).getByText('Học React Native')
    ).toBeTruthy();
  });

  test('dismisses the duration setup sheet from the backdrop', () => {
    render(<FocusScreen />);
    fireEvent.press(screen.getByTestId('focus-item-w1'));

    expect(screen.getByTestId('focus-session-panel')).toBeTruthy();
    fireEvent.press(
      screen.getByTestId('focus-session-panel-backdrop', { includeHiddenElements: true })
    );

    expect(screen.queryByTestId('focus-session-panel')).toBeNull();
    expect(screen.getByTestId('focus-item-w1').props.accessibilityState?.selected).toBe(false);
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
    fireEvent.press(screen.getByTestId('focus-item-w1'));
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
    fireEvent.press(screen.getByTestId('focus-item-w1'));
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
    fireEvent.press(screen.getByTestId('focus-item-w1'));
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
    fireEvent.press(screen.getByTestId('focus-item-w1'));
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));

    expect(readDecisionMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('session-alerts-permission-dialog')).toBeNull();

    // Same session, but on a platform that can present a cue: a failed start
    // still must not open the prompt.
    alertsSupportedMock.mockReturnValue(true);
    sessionValue({ start });
    view.rerender(<FocusScreen />);
    fireEvent.press(screen.getByTestId('focus-item-w1'));
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(2));

    expect(readDecisionMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('session-alerts-permission-dialog')).toBeNull();
  });
});
