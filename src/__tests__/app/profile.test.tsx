import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Fragment as mockFragment, type PropsWithChildren } from 'react';
import { AccessibilityInfo, Text as MockText } from 'react-native';

import RootLayout from '@/app/_layout';
import TabLayout from '@/app/(tabs)/_layout';
import Profile from '@/app/profile';
import { DisplayPreferencesProvider } from '@/context/display-preferences';
import { readPreferences } from '@/services/display-preferences';
import { saveLastDurationMinutes } from '@/services/duration-preference';

const mockLogout = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockProfile = {
  id: 'a', displayName: 'Bảo Ngọc', email: 'ngoc@example.test',
  timeZoneId: 'Asia/Ho_Chi_Minh', defaultSessionMinutes: 50,
};
let mockSignedIn = true;
let mockCanGoBack = true;
jest.mock('@/context/auth-context', () => ({
  AuthProvider: mockFragment,
  useAuth: () => ({
    profile: mockSignedIn ? mockProfile : null,
    status: mockSignedIn ? 'signedIn' : 'signedOut',
    logout: mockLogout,
  }),
}));
jest.mock('@/context/session-context', () => ({ SessionProvider: mockFragment }));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: PropsWithChildren) => children,
}));
jest.mock('@expo-google-fonts/be-vietnam-pro', () => ({ useFonts: jest.fn() }));
jest.mock('expo-router', () => {
  const Navigator = ({ children }: PropsWithChildren) => children;
  return {
    DarkTheme: { dark: true, colors: {} }, DefaultTheme: { dark: false, colors: {} },
    ThemeProvider: Navigator,
    Tabs: Object.assign(Navigator, {
      Screen: ({ options }: { options: { title: string } }) => <MockText>{options.title}</MockText>,
    }),
    Stack: Object.assign(({ children }: PropsWithChildren) => children, {
      Screen: ({ name }: { name: string }) => <MockText>{name}</MockText>,
      Protected: ({ guard, children }: PropsWithChildren<{ guard: boolean }>) => guard ? children : null,
    }),
    useRouter: () => ({ back: mockBack, replace: mockReplace, canGoBack: () => mockCanGoBack }),
  };
});

beforeEach(async () => {
  jest.clearAllMocks();
  mockCanGoBack = mockSignedIn = true;
  await AsyncStorage.clear();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => jest.restoreAllMocks());

test('fourTabsAndProtectedProfile', async () => {
  const tabs = render(<TabLayout />);
  expect(screen.getAllByText(/.+/).map(node => node.props.children)).toEqual([
    'Workspace', 'Tập trung', 'Vườn', 'Thống kê',
  ]);
  tabs.unmount();
  const root = render(<RootLayout />);
  await act(async () => {});
  expect(screen.getByText('profile')).toBeTruthy();
  mockSignedIn = false;
  root.rerender(<RootLayout />);
  await act(async () => {});
  expect(screen.queryByText('profile')).toBeNull();
  expect(screen.getByText('(auth)')).toBeTruthy();
});

const view = () => <DisplayPreferencesProvider userId="a"><Profile /></DisplayPreferencesProvider>;

test('keeps profile choices on this device and restores wind when reduced motion is off', async () => {
  await saveLastDurationMinutes('a', 40);
  const app = render(view());
  expect(await screen.findByText('40 phút')).toBeTruthy();
  expect(screen.getByText('Bảo Ngọc')).toBeTruthy();
  expect(screen.getByText('ngoc@example.test')).toBeTruthy();
  expect(screen.getByText('Asia/Ho_Chi_Minh')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Múi giờ/ })).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: /Thời lượng/ }));
  fireEvent.press(screen.getByTestId('session-duration-25'));
  fireEvent.press(screen.getByTestId('session-duration-apply'));
  expect(screen.getByText('25 phút')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: /Chủ đề/ }));
  fireEvent.press(screen.getByText('Theo hệ thống'));
  const wind = () => screen.getByRole('switch', { name: 'Gió trong Vườn' });
  const motion = () => screen.getByRole('switch', { name: 'Giảm chuyển động' });
  expect(wind()).toBeChecked();
  fireEvent(motion(), 'valueChange', true);
  expect(wind()).toBeDisabled();
  expect(wind()).not.toBeChecked();
  await waitFor(async () => expect(await readPreferences('a')).toMatchObject({
    theme: 'system', durationMinutes: 25, windEnabled: true, reduceMotion: true,
  }));
  app.unmount();
  render(view());
  expect(await screen.findByText('Theo hệ thống')).toBeTruthy();
  expect(screen.getByText('25 phút')).toBeTruthy();
  fireEvent(motion(), 'valueChange', false);
  expect(wind()).toBeChecked();
  fireEvent(wind(), 'valueChange', false);
  expect((await readPreferences('a')).windEnabled).toBe(false);
});

test('pops to the previous screen or restores Workspace on direct entry, and delegates logout', async () => {
  render(view());
  await act(async () => {});
  fireEvent.press(screen.getByRole('button', { name: 'Quay lại' }));
  expect(mockBack).toHaveBeenCalledTimes(1);
  mockCanGoBack = false;
  fireEvent.press(screen.getByRole('button', { name: 'Quay lại' }));
  expect(mockReplace).toHaveBeenCalledWith('/(tabs)/tasks');
  fireEvent.press(screen.getByTestId('profile-logout'));
  expect(mockLogout).toHaveBeenCalledTimes(1);
});
