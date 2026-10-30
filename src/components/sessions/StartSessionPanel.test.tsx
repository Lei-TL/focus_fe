import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { StartSessionPanel } from '@/components/sessions/StartSessionPanel';
import type { SessionContextValue } from '@/context/session-context';
import { LAST_DURATION_MINUTES_KEY } from '@/services/duration-preference';

let mockProfile: { defaultSessionMinutes: number } | null = null;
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

jest.mock('@/context/session-context', () => ({
  useSession: () => mockSession,
}));

const storage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
};

function selected(testID: string): boolean {
  return screen.getByTestId(testID).props.accessibilityState?.selected === true;
}

function disabled(testID: string): boolean {
  return screen.getByTestId(testID).props.accessibilityState?.disabled === true;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockProfile = null;
  storage.getItem.mockResolvedValue(null);
  storage.setItem.mockResolvedValue(undefined);
  mockSession = {
    state: { kind: 'idle' },
    isStarting: false,
    isEnding: false,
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
  test('offers the three presets and follows a profile that loads after mount', () => {
    const view = render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    expect(selected('session-duration-50')).toBe(true);
    expect(screen.getByTestId('session-duration-25')).toBeTruthy();
    expect(screen.getByTestId('session-duration-90')).toBeTruthy();
    expect(screen.queryByTestId('session-duration-15')).toBeNull();
    expect(screen.queryByTestId('session-duration-45')).toBeNull();

    mockProfile = { defaultSessionMinutes: 40 };
    view.rerender(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);

    // 40 is not a preset, so the profile value must be added and highlighted.
    expect(selected('session-duration-40')).toBe(true);
    expect(screen.queryByTestId('session-duration-45')).toBeNull();

    fireEvent.press(screen.getByTestId('session-start'));
    expect(mockSession.start).toHaveBeenCalledWith({
      workItemId: 'w1',
      workItemTitle: 'Việc',
      plannedSeconds: 2400,
    });
  });

  test('clamps an out-of-range profile default to 15–90 minutes', () => {
    mockProfile = { defaultSessionMinutes: 5 };

    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);

    expect(selected('session-duration-15')).toBe(true);
    expect(screen.queryByTestId('session-duration-5')).toBeNull();
  });

  test('keeps the user choice when the profile value does not change', () => {
    mockProfile = { defaultSessionMinutes: 30 };
    const view = render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);

    fireEvent.press(screen.getByTestId('session-duration-90'));
    expect(selected('session-duration-90')).toBe(true);

    view.rerender(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);

    expect(selected('session-duration-90')).toBe(true);
  });

  test('reveals a 5-minute stepper for a custom duration', () => {
    mockProfile = { defaultSessionMinutes: 50 };

    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    expect(screen.queryByTestId('session-duration-stepper')).toBeNull();

    fireEvent.press(screen.getByTestId('session-duration-custom'));
    expect(screen.getByTestId('session-duration-stepper')).toBeTruthy();

    fireEvent.press(screen.getByTestId('session-duration-decrease'));
    expect(screen.getAllByText('45 phút').length).toBeGreaterThan(0);

    fireEvent.press(screen.getByTestId('session-duration-increase'));
    fireEvent.press(screen.getByTestId('session-duration-increase'));
    expect(screen.getAllByText('55 phút').length).toBeGreaterThan(0);

    fireEvent.press(screen.getByTestId('session-start'));
    expect(mockSession.start).toHaveBeenCalledWith({
      workItemId: 'w1',
      workItemTitle: 'Việc',
      plannedSeconds: 3300,
    });
  });

  test('clamps the stepper at 15 and 90 minutes', () => {
    mockProfile = { defaultSessionMinutes: 15 };
    const view = render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    fireEvent.press(screen.getByTestId('session-duration-custom'));
    expect(disabled('session-duration-decrease')).toBe(true);
    expect(disabled('session-duration-increase')).toBe(false);
    view.unmount();

    mockProfile = { defaultSessionMinutes: 90 };
    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    fireEvent.press(screen.getByTestId('session-duration-custom'));
    expect(disabled('session-duration-increase')).toBe(true);
    expect(disabled('session-duration-decrease')).toBe(false);

    fireEvent.press(screen.getByTestId('session-duration-decrease'));
    expect(screen.getAllByText('85 phút').length).toBeGreaterThan(0);
  });

  test('shows the local planned end and updates it with the duration', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 9, 20, 23, 30));
    mockProfile = { defaultSessionMinutes: 50 };

    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);
    expect(screen.getByTestId('session-planned-end')).toHaveTextContent(/00:20/);

    fireEvent.press(screen.getByTestId('session-duration-90'));
    expect(screen.getByTestId('session-planned-end')).toHaveTextContent(/01:00/);
  });

  test('prefers the last started duration and remembers it after a successful start', async () => {
    storage.getItem.mockResolvedValue('35');

    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);

    await waitFor(() => expect(screen.getAllByText('35 phút').length).toBeGreaterThan(0));
    // 35 is not a chip, so the stepper opens automatically to show it.
    expect(screen.getByTestId('session-duration-stepper')).toBeTruthy();
    expect(screen.queryByTestId('session-duration-35')).toBeNull();

    fireEvent.press(screen.getByTestId('session-start'));

    await waitFor(() =>
      expect(mockSession.start).toHaveBeenCalledWith({
        workItemId: 'w1',
        workItemTitle: 'Việc',
        plannedSeconds: 2100,
      })
    );
    expect(storage.setItem).toHaveBeenCalledWith(LAST_DURATION_MINUTES_KEY, '35');
  });

  test('falls back to the profile default when storage cannot be read', async () => {
    storage.getItem.mockRejectedValue(new Error('storage unavailable'));
    mockProfile = { defaultSessionMinutes: 40 };

    render(<StartSessionPanel workItemId="w1" workItemTitle="Việc" />);

    await waitFor(() => expect(selected('session-duration-40')).toBe(true));
    expect(screen.getByTestId('session-planned-end')).toBeTruthy();
  });
});
