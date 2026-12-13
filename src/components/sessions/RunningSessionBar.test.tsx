import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text as MockText } from 'react-native';

import TabLayout from '@/app/(tabs)/_layout';
import type { SessionState } from '@/context/session-context';

const mockNavigate = jest.fn();
const mockStart = jest.fn();
const mockEnd = jest.fn();
const active = {
  sessionId: 's1', workItemId: 'w1', workItemTitle: 'Sửa lỗi timeout',
  serverStartTime: '2026-10-20T01:00:00Z', plannedSeconds: 3000, clockOffsetMs: 30_000,
};
let mockSession: SessionState;
let mockTab: string;
let mockNow: number;

jest.mock('@/context/session-context', () => ({
  useSession: () => ({ state: mockSession, start: mockStart, end: mockEnd }),
  useSessionClock: () => mockNow,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate }),
  Tabs: Object.assign(
    ({ tabBar }: { tabBar?: (props: unknown) => ReactNode }) =>
      tabBar?.({ state: { routes: [{ name: mockTab }], index: 0 } }) ?? null,
    { Screen: () => null }
  ),
}));
jest.mock('expo-router/js-tabs', () => ({
  BottomTabBar: () => <MockText>Tabs</MockText>,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockNow = Date.parse(active.serverStartTime) + 1_914_000;
  mockSession = { kind: 'active', session: active };
  mockTab = 'tasks';
});

test('returns from any other tab to the running session without starting another one', () => {
  const view = render(<TabLayout />);
  expect(screen.getByText('Tabs')).toBeTruthy();
  expect(screen.getByTestId('running-session-timer')).toHaveTextContent('32:24');
  for (const tab of ['garden', 'history']) {
    mockTab = tab;
    view.rerender(<TabLayout />);
    expect(screen.getByTestId('running-session-bar')).toBeEnabled();
  }
  mockNow += 1000;
  view.rerender(<TabLayout />);
  expect(screen.getByTestId('running-session-timer')).toHaveTextContent('32:25');
  fireEvent.press(screen.getByTestId('running-session-bar'));
  expect(mockNavigate).toHaveBeenCalledWith('/(tabs)/focus');
  expect(mockStart).not.toHaveBeenCalled();
  expect(mockEnd).not.toHaveBeenCalled();

  mockTab = 'focus';
  view.rerender(<TabLayout />);
  expect(screen.queryByTestId('running-session-bar')).toBeNull();
  expect(screen.queryByText('Tabs')).toBeNull();
});

test('restores ordinary tabs after the session closes', () => {
  mockTab = 'focus';
  mockSession = { kind: 'idle' };
  render(<TabLayout />);
  expect(screen.getByText('Tabs')).toBeTruthy();
  expect(screen.queryByTestId('running-session-bar')).toBeNull();
});
