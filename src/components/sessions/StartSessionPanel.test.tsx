import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { StartSessionPanel } from '@/components/sessions/StartSessionPanel';
import type { SessionContextValue } from '@/context/session-context';
import { LAST_DURATION_MINUTES_KEY } from '@/services/duration-preference';
import { SessionClientError } from '@/services/session-error';

let mockProfile: { id: string; defaultSessionMinutes: number } | null;
let mockPreferences: { durationMinutes: number | null; ready: boolean };
let mockSession: SessionContextValue;

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

jest.mock('@/context/auth-context', () => ({
  useAuth: () => ({ profile: mockProfile }),
}));

jest.mock('@/context/display-preferences', () => ({
  useDisplayPreferences: () => mockPreferences,
}));

jest.mock('@/context/session-context', () => ({
  useSession: () => mockSession,
}));

const storage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
};

function openDuration() {
  fireEvent.press(screen.getByTestId('session-duration'));
}

function apply() {
  fireEvent.press(screen.getByRole('button', { name: 'Áp dụng' }));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = { id: 'a', defaultSessionMinutes: 50 };
  mockPreferences = { durationMinutes: null, ready: true };
  storage.getItem.mockResolvedValue(null);
  storage.setItem.mockResolvedValue(undefined);
  mockSession = {
    state: { kind: 'idle' },
    isStarting: false,
    isEnding: false,
    pauseState: { isPaused: false, pausedAtMs: null, accumulatedPausedMs: 0 },
    events: {
      sent: 0,
      pending: 0,
      failed: 0,
      duplicate: 0,
      lastError: null,
      stoppedReason: null,
      appState: 'active',
    },
    start: jest.fn(),
    end: jest.fn(),
    pause: jest.fn(),
    resumePause: jest.fn(),
    resume: jest.fn(),
    dismissResult: jest.fn(),
    recovery: { status: 'idle', message: null },
    checkedOnce: true,
    latestSessionByWorkItem: {},
    checkCurrent: jest.fn(),
  };
});

afterEach(() => {
  jest.useRealTimers();
});

describe('StartSessionPanel duration', () => {
  test('applyDoesNotStart: waits for an explicit start before converting or saving', async () => {
    mockProfile = { id: 'a', defaultSessionMinutes: 25 };
    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    openDuration();
    expect(screen.getByRole('radio', { name: '25 phút', checked: true })).toBeTruthy();
    fireEvent.press(screen.getByRole('radio', { name: '50 phút' }));
    apply();

    expect(screen.queryByTestId('session-duration-sheet')).toBeNull();
    expect(screen.getByTestId('session-duration')).toHaveTextContent('50 phút');
    expect(mockSession.start).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('session-start'));
    expect(mockSession.start).toHaveBeenCalledWith({
      workItemId: 'w1', workItemTitle: 'Việc', plannedSeconds: 3000,
    });
    await waitFor(() =>
      expect(storage.setItem).toHaveBeenCalledWith(`${LAST_DURATION_MINUTES_KEY}.a`, '50')
    );
  });

  test('cancelKeepsSelection: discards a draft preset on close or backdrop', () => {
    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    fireEvent.press(screen.getByTestId('session-duration-decrease'));
    for (const button of ['session-duration-close', 'session-duration-sheet-backdrop']) {
      openDuration();
      expect(screen.getByRole('radio', { name: 'Tùy chỉnh', checked: true })).toBeTruthy();
      fireEvent.press(screen.getByRole('radio', { name: '90 phút' }));
      fireEvent.press(screen.getByTestId(button, { includeHiddenElements: true }));
      expect(screen.getByTestId('session-duration')).toHaveTextContent('45 phút');
    }
    expect(mockSession.start).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  test('rejects malformed custom minutes, then applies a valid value between steps', () => {
    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    openDuration();
    fireEvent.press(screen.getByRole('radio', { name: 'Tùy chỉnh' }));
    for (const value of ['14', '91', '25.5', '150', '']) {
      fireEvent.changeText(screen.getByLabelText('Số phút'), value);
      apply();
      expect(screen.getByRole('alert')).toHaveTextContent(/15.*90/);
    }
    fireEvent.changeText(screen.getByLabelText('Số phút'), '37');
    expect(screen.queryByRole('alert')).toBeNull();
    apply();
    expect(screen.getByTestId('session-duration')).toHaveTextContent('37 phút');
    fireEvent.press(screen.getByTestId('session-start'));
    expect(mockSession.start).toHaveBeenCalledWith({
      workItemId: 'w1', workItemTitle: 'Việc', plannedSeconds: 2220,
    });
  });

  test('keeps the stepper within 15 and 90, including an out-of-range profile', () => {
    mockProfile = { id: 'a', defaultSessionMinutes: 5 };
    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    expect(screen.getByTestId('session-duration')).toHaveTextContent('15 phút');
    expect(screen.getByTestId('session-duration-decrease')).toBeDisabled();
    fireEvent.press(screen.getByTestId('session-duration-increase'));
    expect(screen.getByTestId('session-duration')).toHaveTextContent('20 phút');
    openDuration();
    fireEvent.press(screen.getByRole('radio', { name: '90 phút' }));
    apply();
    expect(screen.getByTestId('session-duration-increase')).toBeDisabled();
    fireEvent.press(screen.getByTestId('session-duration-decrease'));
    expect(screen.getByTestId('session-duration')).toHaveTextContent('85 phút');
  });

  test('updates the local planned end in the sheet', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 9, 20, 23, 30));
    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    openDuration();
    expect(screen.getByTestId('session-planned-end')).toHaveTextContent(/00:20/);
    fireEvent.press(screen.getByRole('radio', { name: '90 phút' }));
    expect(screen.getByTestId('session-planned-end')).toHaveTextContent(/01:00/);
  });

  test('prefers explicit choice, then account settings, then last start, then profile', async () => {
    storage.getItem.mockResolvedValue('35');
    mockProfile = { id: 'a', defaultSessionMinutes: 40 };
    const panel = <StartSessionPanel workItemId="w1" workItemTitle="Việc" />;
    const view = render(panel);
    expect(screen.getByTestId('session-duration')).toHaveTextContent('40 phút');
    await waitFor(() => expect(screen.getByTestId('session-duration')).toHaveTextContent('35 phút'));
    mockPreferences.durationMinutes = 25;
    view.rerender(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    expect(screen.getByTestId('session-duration')).toHaveTextContent('25 phút');
    fireEvent.press(screen.getByTestId('session-duration-increase'));
    mockPreferences.durationMinutes = 90;
    view.rerender(<StartSessionPanel workItemId="w2" workItemTitle="Việc khác" />);
    expect(screen.getByTestId('session-duration')).toHaveTextContent('30 phút');
  });

  test('ignores a previous account’s late read and discards its chosen minutes', async () => {
    let resolveA!: (minutes: string) => void;
    storage.getItem.mockReturnValueOnce(new Promise((resolve) => { resolveA = resolve; }));
    storage.getItem.mockRejectedValueOnce(new Error('storage unavailable'));
    const view = render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    fireEvent.press(screen.getByTestId('session-duration-increase'));
    expect(screen.getByTestId('session-duration')).toHaveTextContent('55 phút');
    mockProfile = { id: 'b', defaultSessionMinutes: 40 };
    view.rerender(<StartSessionPanel workItemId="w2" workItemTitle="Việc khác" />);
    await act(async () => resolveA('25'));
    expect(screen.getByTestId('session-duration')).toHaveTextContent('40 phút');
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() =>
      expect(storage.setItem).toHaveBeenCalledWith(`${LAST_DURATION_MINUTES_KEY}.b`, '40')
    );
  });

  test('prevents a second tap while starting and remembers only a successful retry', async () => {
    let rejectStart!: (error: Error) => void;
    const start = jest.fn().mockImplementationOnce(
      () => new Promise((_, reject) => { rejectStart = reject; })
    ).mockResolvedValueOnce(undefined);
    mockSession.start = start;
    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    fireEvent.press(screen.getByTestId('session-start'));
    fireEvent.press(screen.getByTestId('session-start'));
    expect(start).toHaveBeenCalledTimes(1);
    await act(async () => rejectStart(new Error('offline')));
    expect(screen.getByTestId('session-start-error')).toBeTruthy();
    expect(storage.setItem).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() => expect(storage.setItem).toHaveBeenCalledTimes(1));
    expect(start).toHaveBeenCalledTimes(2);
  });

  test.each(['w1', 'w2'])('a fresh Open list while viewing %s releases a stale closed-item block', async (duringRefresh) => {
    mockSession.start = jest.fn()
      .mockRejectedValueOnce(new SessionClientError({ code: 'workItemNotOpen', status: 409, message: 'Đã đóng.' }))
      .mockResolvedValueOnce(undefined);
    const panel = (id: string, disabled = false) => (
      <StartSessionPanel workItemId={id} workItemTitle={id} disabled={disabled} />
    );
    const view = render(panel('w1'));
    fireEvent.press(screen.getByTestId('session-duration-increase'));
    fireEvent.press(screen.getByTestId('session-start'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Đã đóng.');
    expect(screen.getByTestId('session-start')).toBeDisabled();
    view.rerender(panel(duringRefresh));
    view.rerender(panel(duringRefresh, true));
    fireEvent.press(screen.getByTestId('session-start'));
    expect(mockSession.start).toHaveBeenCalledTimes(1);
    view.rerender(panel(duringRefresh));
    view.rerender(panel('w1'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByTestId('session-start')).toBeEnabled();
    expect(screen.getByTestId('session-duration')).toHaveTextContent('55 phút');
    fireEvent.press(screen.getByTestId('session-start'));
    await waitFor(() => expect(storage.setItem).toHaveBeenCalledTimes(1));
    expect(mockSession.start).toHaveBeenLastCalledWith({ workItemId: 'w1', workItemTitle: 'w1', plannedSeconds: 3300 });
  });

  test('refreshing or changing work items cannot hide a running session conflict', async () => {
    mockSession.start = jest.fn().mockRejectedValue(new SessionClientError({
      code: 'activeSessionExists', status: 409, sessionId: 's1', message: 'Đang có phiên.',
    }));
    const view = render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    fireEvent.press(screen.getByTestId('session-start'));
    expect(await screen.findByTestId('session-open-active')).toBeTruthy();
    view.rerender(<StartSessionPanel workItemId="w2" workItemTitle="Việc khác" disabled />);
    view.rerender(<StartSessionPanel workItemId="w2" workItemTitle="Việc khác" />);
    expect(screen.queryByTestId('session-start')).toBeNull();
    expect(screen.getByTestId('session-open-active')).toBeTruthy();
  });

  test.each(['checking', 'unavailable', 'conflict'] as const)(
    'does not start during %s recovery',
    (status) => {
      mockSession.recovery = { status, message: null };
      render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
      fireEvent.press(screen.getByTestId('session-start'));
      expect(mockSession.start).not.toHaveBeenCalled();
    }
  );
});
