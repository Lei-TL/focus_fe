import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';
import { router } from 'expo-router';
import * as Native from 'react-native';

import RegisterScreen from '@/app/(auth)/register';
import { useAuth, type AuthContextValue } from '@/context/auth-context';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), canGoBack: () => false },
}));

jest.mock('@/context/auth-context', () => ({
  useAuth: jest.fn(),
}));

const useAuthMock = useAuth as jest.Mock;
const replaceMock = router.replace as jest.Mock;

function httpError(status: number, data?: unknown): AxiosError {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', String(status), config, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data,
  });
}

function mockAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  const value: AuthContextValue = {
    status: 'signedOut',
    profile: null,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    retryBootstrap: jest.fn(),
    retryLogout: jest.fn(),
    ...overrides,
  };
  useAuthMock.mockReturnValue(value);
  return value;
}

function fillForm(password = 'password12345') {
  fireEvent.changeText(screen.getByTestId('register-displayName'), 'Người dùng');
  fireEvent.changeText(screen.getByTestId('register-email'), 'user@example.com');
  fireEvent.changeText(screen.getByTestId('register-password'), password);
}

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => jest.restoreAllMocks());

describe('RegisterScreen', () => {
  test('blocks submit and shows validation when fields are empty', () => {
    const value = mockAuth();

    render(<RegisterScreen />);
    fireEvent.press(screen.getByTestId('register-submit'));

    expect(screen.getByTestId('register-error')).toBeTruthy();
    expect(value.register).not.toHaveBeenCalled();
  });

  test('announces validation errors politely', () => {
    mockAuth();

    render(<RegisterScreen />);
    fireEvent.press(screen.getByTestId('register-submit'));

    const alert = screen.getByTestId('register-error');
    expect(alert.props.accessibilityLiveRegion).toBe('polite');
    expect(alert.props.accessibilityRole).toBe('alert');
  });

  test('rejects a password shorter than the contract minimum', () => {
    const value = mockAuth();

    render(<RegisterScreen />);
    fillForm('12345678901');
    fireEvent.press(screen.getByTestId('register-submit'));

    expect(screen.getByText(/tối thiểu 12 ký tự/)).toBeTruthy();
    expect(value.register).not.toHaveBeenCalled();
  });

  test('registerPreservesEmailOnly with exactly 12 password characters', async () => {
    const register = jest.fn().mockResolvedValue({
      id: '1',
      email: 'user@example.com',
      displayName: 'Người dùng',
      seed: 0,
      defaultSessionMinutes: 50,
      timeZoneId: 'Asia/Ho_Chi_Minh',
      role: 'Member',
    });
    mockAuth({ register });

    render(<RegisterScreen />);
    fillForm('123456789012');
    fireEvent.changeText(screen.getByTestId('register-email'), '  user@example.com  ');
    fireEvent.press(screen.getByTestId('register-submit'));

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith({
      pathname: '/(auth)/login',
      params: { email: 'user@example.com' },
    }));
    expect(register).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: '123456789012',
      displayName: 'Người dùng',
    });
  });

  test('on a short screen the editable form reports errors and allows a network retry', async () => {
    jest.spyOn(Native, 'useWindowDimensions').mockReturnValue({
      width: 320, height: 568, scale: 2, fontScale: 2,
    });
    const register = jest.fn().mockRejectedValueOnce(new AxiosError('offline')).mockResolvedValue({
      email: 'user@example.com',
    });
    mockAuth({ register });
    render(<RegisterScreen />);
    fillForm();
    fireEvent(screen.getByLabelText('Mật khẩu'), 'focus');
    expect(screen.UNSAFE_getByType(Native.ScrollView).props.keyboardShouldPersistTaps).toBe('handled');
    fireEvent(screen.getByLabelText('Mật khẩu'), 'submitEditing');
    expect(await screen.findByRole('alert')).toHaveTextContent(/kết nối/);
    fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(replaceMock).toHaveBeenCalledTimes(1));
    expect(register).toHaveBeenCalledTimes(2);
  });

  test('shows a 409 message when the email already exists', async () => {
    const register = jest.fn().mockRejectedValue(httpError(409));
    mockAuth({ register });

    render(<RegisterScreen />);
    fillForm();
    fireEvent.press(screen.getByTestId('register-submit'));

    await waitFor(() => expect(screen.getByText('Email này đã được đăng ký.')).toBeTruthy());
    expect(replaceMock).not.toHaveBeenCalled();
  });

  test.each([
    ['email', 'Email', 'invalid'],
    ['DisplayName', 'Họ tên', 'x'.repeat(201)],
    ['password', 'Mật khẩu', 'x'.repeat(129)],
  ])('shows a 400 error for %s next to its registration field', async (field, label, value) => {
    mockAuth({ register: jest.fn().mockRejectedValue(httpError(400, {
      errors: { [field]: ['Invalid field.'] },
    })) });
    render(<RegisterScreen />);
    fillForm();
    fireEvent.changeText(screen.getByLabelText(label), value);
    fireEvent.press(screen.getByTestId('register-submit'));

    expect(await screen.findByRole('alert')).toHaveTextContent(`${label} chưa hợp lệ. Vui lòng kiểm tra lại.`);
    expect(screen.getByLabelText(label).props.accessibilityHint).toContain(`${label} chưa hợp lệ`);
    if (field !== 'password') {
      expect(screen.getByLabelText('Mật khẩu').props.accessibilityHint).toBe('Tối thiểu 12 ký tự.');
    }
    expect(replaceMock).not.toHaveBeenCalled();
  });

  test('shows a form-level message when a 400 response has no field errors', async () => {
    const register = jest.fn().mockRejectedValue(httpError(400));
    mockAuth({ register });

    render(<RegisterScreen />);
    fillForm();
    fireEvent.press(screen.getByTestId('register-submit'));

    await waitFor(() => expect(screen.getByText(/chưa hợp lệ/)).toBeTruthy());
    expect(screen.getByLabelText('Email').props.accessibilityHint).toBeUndefined();
    expect(screen.getByLabelText('Mật khẩu').props.accessibilityHint).toBe('Tối thiểu 12 ký tự.');
  });

  test('shows the device time zone that will be sent on register', () => {
    mockAuth();

    render(<RegisterScreen />);

    expect(screen.getByTestId('register-timezone')).toHaveTextContent(
      /Dùng múi giờ thiết bị: /
    );
  });

  test('toggles password visibility from the trailing action', () => {
    mockAuth();

    render(<RegisterScreen />);

    expect(screen.getByTestId('register-password').props.secureTextEntry).toBe(true);
    fireEvent.press(screen.getByTestId('register-password-toggle'));
    expect(screen.getByTestId('register-password').props.secureTextEntry).toBe(false);
    expect(screen.getByLabelText('Ẩn mật khẩu')).toBeTruthy();
  });

  test('submits when Enter is pressed in the password field', async () => {
    const register = jest.fn().mockResolvedValue({
      id: '1',
      email: 'user@example.com',
      displayName: 'Người dùng',
      seed: 0,
      defaultSessionMinutes: 50,
      timeZoneId: 'Asia/Ho_Chi_Minh',
      role: 'User',
    });
    mockAuth({ register });

    render(<RegisterScreen />);
    fillForm();
    fireEvent(screen.getByTestId('register-password'), 'submitEditing');

    await waitFor(() => expect(register).toHaveBeenCalledTimes(1));
  });
});
