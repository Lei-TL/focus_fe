import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';
import { router, useLocalSearchParams } from 'expo-router';

import LoginScreen from '@/app/(auth)/login';
import { useAuth, type AuthContextValue } from '@/context/auth-context';

jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  router: { replace: jest.fn(), canGoBack: () => false },
}));

jest.mock('@/context/auth-context', () => ({
  useAuth: jest.fn(),
}));

const useAuthMock = useAuth as jest.Mock;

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

function fillForm() {
  fireEvent.changeText(screen.getByTestId('login-email'), 'user@example.com');
  fireEvent.changeText(screen.getByTestId('login-password'), 'password12345');
}

beforeEach(() => {
  jest.clearAllMocks();
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
});

describe('LoginScreen', () => {
  test('prefills only the registered email and lets the user correct it', () => {
    mockAuth();
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      email: 'first+test@example.com', password: 'never-read',
    });
    render(<LoginScreen />);
    expect(screen.getByLabelText('Email')).toHaveDisplayValue('first+test@example.com');
    expect(screen.getByLabelText('Mật khẩu')).toHaveDisplayValue('');
    fireEvent.changeText(screen.getByLabelText('Email'), 'second@example.com');
    expect(screen.getByLabelText('Email')).toHaveDisplayValue('second@example.com');
  });

  test('a direct link still has a way back to the welcome screen', () => {
    mockAuth();
    render(<LoginScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Quay lại' }));
    expect(router.replace).toHaveBeenCalledWith('/(auth)/welcome');
  });

  test('allows an explicit network retry without losing credentials', async () => {
    const login = jest.fn().mockRejectedValueOnce(new AxiosError('offline')).mockResolvedValue(undefined);
    mockAuth({ login });
    render(<LoginScreen />);
    fillForm();
    fireEvent.press(screen.getByTestId('login-submit'));
    fireEvent.press(await screen.findByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(login).toHaveBeenCalledTimes(2);
    expect(login).toHaveBeenLastCalledWith({ email: 'user@example.com', password: 'password12345' });
  });

  test('blocks submit and shows validation when fields are empty', () => {
    const value = mockAuth();

    render(<LoginScreen />);
    fireEvent.press(screen.getByTestId('login-submit'));

    expect(screen.getByTestId('login-error')).toBeTruthy();
    expect(value.login).not.toHaveBeenCalled();
  });

  test('reports an invalid email from the server on the login email field', async () => {
    mockAuth({ login: jest.fn().mockRejectedValue(httpError(400, {
      errors: { email: ['Not a valid email address.'] },
    })) });
    render(<LoginScreen />);
    fillForm();
    fireEvent.changeText(screen.getByLabelText('Email'), 'invalid');
    fireEvent.press(screen.getByTestId('login-submit'));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Email chưa hợp lệ/);
    expect(screen.getByLabelText('Email').props.accessibilityHint).toMatch(/Email chưa hợp lệ/);
    expect(screen.getByLabelText('Mật khẩu').props.accessibilityHint).toBeUndefined();
    fireEvent.changeText(screen.getByLabelText('Email'), 'corrected@example.com');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('shows a 401 message when the credentials are rejected', async () => {
    const login = jest.fn().mockRejectedValue(httpError(401));
    mockAuth({ login });

    render(<LoginScreen />);
    fillForm();
    fireEvent.press(screen.getByTestId('login-submit'));

    await waitFor(() =>
      expect(screen.getByText('Email hoặc mật khẩu không đúng.')).toBeTruthy()
    );
    expect(login).toHaveBeenCalledWith({ email: 'user@example.com', password: 'password12345' });
  });

  test('shows a 429 message when rate limited', async () => {
    const login = jest.fn().mockRejectedValue(httpError(429));
    mockAuth({ login });

    render(<LoginScreen />);
    fillForm();
    fireEvent.press(screen.getByTestId('login-submit'));

    await waitFor(() => expect(screen.getByText(/quá nhanh/)).toBeTruthy());
  });

  test('shows a loading indicator while the login is in flight', async () => {
    let release: (value: void) => void = () => undefined;
    const login = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        })
    );
    mockAuth({ login });

    render(<LoginScreen />);
    fillForm();
    fireEvent.press(screen.getByTestId('login-submit'));

    expect(screen.getByTestId('login-submitting')).toBeTruthy();

    await act(async () => {
      release();
    });

    await waitFor(() => expect(screen.queryByTestId('login-submitting')).toBeNull());
  });

  test('offers a bootstrap retry when the session could not be restored', () => {
    const retryBootstrap = jest.fn();
    mockAuth({ status: 'retryableError', retryBootstrap });

    render(<LoginScreen />);

    expect(screen.getByTestId('login-retry-banner')).toBeTruthy();
    fireEvent.press(screen.getByText('Thử lại'));
    expect(retryBootstrap).toHaveBeenCalledTimes(1);
  });

  test('toggles password visibility from the trailing action', () => {
    mockAuth();

    render(<LoginScreen />);

    expect(screen.getByTestId('login-password').props.secureTextEntry).toBe(true);
    fireEvent.press(screen.getByTestId('login-password-toggle'));
    expect(screen.getByTestId('login-password').props.secureTextEntry).toBe(false);
    expect(screen.getByLabelText('Ẩn mật khẩu')).toBeTruthy();
    fireEvent.press(screen.getByTestId('login-password-toggle'));
    expect(screen.getByTestId('login-password').props.secureTextEntry).toBe(true);
    expect(screen.getByLabelText('Hiện mật khẩu')).toBeTruthy();
  });

  test('submits when Enter is pressed in the email or password field', async () => {
    const login = jest.fn().mockResolvedValue(undefined);
    mockAuth({ login });

    render(<LoginScreen />);
    fillForm();
    fireEvent(screen.getByTestId('login-email'), 'submitEditing');
    await waitFor(() => expect(login).toHaveBeenCalledTimes(1));

    fireEvent(screen.getByTestId('login-password'), 'submitEditing');
    await waitFor(() => expect(login).toHaveBeenCalledTimes(2));
  });

  test('announces validation errors politely', () => {
    mockAuth();

    render(<LoginScreen />);
    fireEvent.press(screen.getByTestId('login-submit'));

    const alert = screen.getByTestId('login-error');
    expect(alert.props.accessibilityLiveRegion).toBe('polite');
    expect(alert.props.accessibilityRole).toBe('alert');
  });
});
