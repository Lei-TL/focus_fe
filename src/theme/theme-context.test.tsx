import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Native from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { AppThemeProvider, isDaytimeInTimeZone, useAppTheme } from '@/theme/theme-context';
import { darkColors, lightColors } from '@/theme/tokens';

afterEach(() => jest.restoreAllMocks());

function ThemeControls() {
  const { mode, setMode } = useAppTheme();
  return (
    <>
      <TextField testID="name" label="Tên" error="Thiếu tên" />
      <Button
        label={mode}
        variant="ghost"
        onPress={() => setMode(mode === 'dark' ? 'system' : 'dark')}
      />
    </>
  );
}

it('switches between daytime and nighttime palettes based on the user timezone in auto mode', () => {
  expect(isDaytimeInTimeZone('Asia/Ho_Chi_Minh', new Date('2026-12-14T02:00:00Z'))).toBe(true); // 09:00 local
  expect(isDaytimeInTimeZone('Asia/Ho_Chi_Minh', new Date('2026-12-14T14:00:00Z'))).toBe(false); // 21:00 local

  jest.useFakeTimers();
  try {
    jest.setSystemTime(new Date('2026-12-14T02:00:00Z'));
    const dayView = render(
      <AppThemeProvider timeZoneId="Asia/Ho_Chi_Minh">
        <ThemeControls />
      </AppThemeProvider>
    );
    expect(screen.getByTestId('name')).toHaveStyle({ color: lightColors.text });
    dayView.unmount();

    jest.setSystemTime(new Date('2026-12-14T14:00:00Z'));
    render(
      <AppThemeProvider timeZoneId="Asia/Ho_Chi_Minh">
        <ThemeControls />
      </AppThemeProvider>
    );
    expect(screen.getByTestId('name')).toHaveStyle({ color: darkColors.text });
  } finally {
    jest.useRealTimers();
  }
});

it('startsDarkOnLightDevice', () => {
  const scheme = jest.spyOn(Native, 'useColorScheme').mockReturnValue('light');
  const app = () => (
    <AppThemeProvider>
      <ThemeControls />
    </AppThemeProvider>
  );
  const { rerender } = render(app());
  fireEvent.press(screen.getByRole('button', { name: 'auto' }));
  expect(darkColors.background).toBe('#0B192D');
  expect(screen.getByTestId('name')).toHaveStyle({ color: darkColors.text });
  expect(screen.getByRole('alert')).toHaveStyle({ color: darkColors.danger });

  fireEvent.press(screen.getByRole('button', { name: 'dark' }));
  expect(screen.getByTestId('name')).toHaveStyle({ color: lightColors.text });
  expect(screen.getByRole('alert')).toHaveStyle({ color: lightColors.danger });
  expect(screen.getByText('system')).toHaveStyle({ color: lightColors.primary });

  scheme.mockReturnValue('dark');
  rerender(app());
  expect(screen.getByTestId('name')).toHaveStyle({ color: darkColors.text });
  fireEvent.press(screen.getByRole('button', { name: 'system' }));
  scheme.mockReturnValue('light');
  rerender(app());
  expect(screen.getByTestId('name')).toHaveStyle({ color: darkColors.text });
});

it('keyboardAndLargeType', () => {
  jest.spyOn(Native, 'useWindowDimensions').mockReturnValue({
    width: 320, height: 568, scale: 2, fontScale: 2,
  });
  const save = jest.fn();
  const close = jest.fn();
  render(
    <AppThemeProvider>
      <BottomSheet
        visible
        title="Thay đổi thời lượng phiên tập trung"
        testID="sheet"
        closeTestID="close"
        onClose={close}
      >
        <TextField testID="duration" keyboardType="number-pad" label="Số phút" />
        <Button label="Lưu thay đổi" onPress={save} />
      </BottomSheet>
    </AppThemeProvider>
  );
  fireEvent(screen.getByTestId('duration'), 'focus');
  expect(screen.UNSAFE_getByType(Native.KeyboardAvoidingView).props.behavior).toBe('padding');
  const body = screen.UNSAFE_getByType(Native.ScrollView);
  expect(body.props.keyboardShouldPersistTaps).toBe('handled');
  expect(screen.getByRole('button', { name: 'Đóng' })).toHaveStyle({ minWidth: 44, minHeight: 44 });
  fireEvent.press(screen.getByRole('button', { name: 'Lưu thay đổi' }));
  expect(save).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByRole('button', { name: 'Đóng' }));
  expect(close).toHaveBeenCalledTimes(1);
});

it('blocks duplicate presses during a pending action and when disabled', () => {
  const press = jest.fn();
  const { rerender } = render(<Button label="Lưu" onPress={press} loading />);
  const busy = screen.getByRole('button', { name: 'Lưu', busy: true });
  expect(busy).toBeDisabled();
  fireEvent.press(busy);
  rerender(<Button label="Lưu" onPress={press} disabled />);
  fireEvent.press(screen.getByRole('button', { name: 'Lưu' }));
  expect(press).not.toHaveBeenCalled();
});
