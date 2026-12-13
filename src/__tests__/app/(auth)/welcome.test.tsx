import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Image } from 'react-native-svg';

import BootstrapScreen from '@/app/index';
import WelcomeScreen from '@/app/(auth)/welcome';
import { WelcomeScene } from '@/components/auth/WelcomeScene';
import { useAuth } from '@/context/auth-context';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn() },
}));
jest.mock('@/context/auth-context', () => ({ useAuth: jest.fn() }));

const useAuthMock = useAuth as jest.Mock;

beforeEach(() => jest.clearAllMocks());

test('welcome offers both account paths, with no credentials attached', () => {
  render(<WelcomeScreen />);
  expect(screen.getByRole('header', { name: 'Gieo mầm tập trung' })).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Tạo tài khoản' }));
  expect(router.push).toHaveBeenLastCalledWith('/(auth)/register');
  fireEvent.press(screen.getByRole('button', { name: 'Đăng nhập' }));
  expect(router.push).toHaveBeenLastCalledWith('/(auth)/login');
});

test('an empty month has a bare pot and no sprout', () => {
  const { rerender } = render(<WelcomeScene />);
  expect(screen.getByRole('image', { name: /Mầm cây/ })).toBeTruthy();
  rerender(<WelcomeScene emptyPot />);
  expect(screen.getByRole('image', { name: /Chậu đất trống/ })).toBeTruthy();
  expect(screen.queryByRole('image', { name: /Mầm cây/ })).toBeNull();
});

test('first session grows one dashed leaf from zero without adding solid leaves', () => {
  const { rerender } = render(<WelcomeScene emptyPot />);
  const barePot = screen.UNSAFE_getAllByType(Image).map(image => image.props.href);
  const outline = () => screen.getByTestId('temporary-leaf-fallback');
  rerender(<WelcomeScene temporaryProgress={0} />);
  const initial = outline().props;
  expect(initial.strokeDasharray).toHaveLength(2);
  expect(initial.matrix[0]).toBeGreaterThan(0);
  expect(screen.UNSAFE_getAllByType(Image).map(image => image.props.href)).toEqual(barePot);

  rerender(<WelcomeScene temporaryProgress={0.5} />);
  const halfway = outline().props;
  expect(halfway.matrix[0]).toBeGreaterThan(initial.matrix[0]);
  expect(halfway.fillOpacity).toBeGreaterThan(initial.fillOpacity);
  rerender(<WelcomeScene temporaryProgress={1} />);
  const complete = outline().props;
  expect(complete.matrix[0]).toBeGreaterThan(halfway.matrix[0]);
  expect(complete.fillOpacity).toBeLessThan(1);
  expect(screen.UNSAFE_getAllByType(Image).map(image => image.props.href)).toEqual(barePot);

  rerender(<WelcomeScene temporaryProgress={1.2} />);
  expect(outline().props.matrix).toEqual(complete.matrix);
  rerender(<WelcomeScene />);
  expect(screen.queryByTestId('temporary-leaf-fallback')).toBeNull();
  expect(screen.UNSAFE_getAllByType(Image)).toHaveLength(barePot.length + 2);
});

test('the 390 by 405 preparation frame keeps the full moon inside the sky', () => {
  render(<WelcomeScene />);
  fireEvent(screen.getByRole('image'), 'layout', { nativeEvent: { layout: { width: 390, height: 405 } } });
  const backdrop = screen.UNSAFE_getAllByType(Image)[0].props;
  // The upper edge of the painted moon is at y=145 in the 1536px window.
  expect(backdrop.y + backdrop.height * 145 / 1536).toBeGreaterThan(0);
});

test('guests start at welcome only after bootstrap finishes', () => {
  useAuthMock.mockReturnValue({ status: 'bootstrapping' });
  const { rerender } = render(<BootstrapScreen />);
  expect(router.replace).not.toHaveBeenCalled();

  useAuthMock.mockReturnValue({ status: 'signedOut' });
  rerender(<BootstrapScreen />);
  expect(router.replace).toHaveBeenCalledWith('/(auth)/welcome');
});

test('signedInSkipsWelcome', () => {
  useAuthMock.mockReturnValue({ status: 'signedIn' });
  render(<BootstrapScreen />);
  expect(router.replace).toHaveBeenCalledTimes(1);
  expect(router.replace).toHaveBeenCalledWith('/(tabs)/tasks');
});

test('a failed restore still leads to the login recovery action', () => {
  useAuthMock.mockReturnValue({ status: 'retryableError' });
  render(<BootstrapScreen />);
  expect(router.replace).toHaveBeenCalledWith('/(auth)/login');
});

test('failed logout stays on the retry screen', () => {
  const retryLogout = jest.fn();
  useAuthMock.mockReturnValue({ status: 'logoutError', retryLogout });
  render(<BootstrapScreen />);
  fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));
  expect(retryLogout).toHaveBeenCalledTimes(1);
  expect(router.replace).not.toHaveBeenCalled();
});
