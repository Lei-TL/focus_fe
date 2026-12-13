import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Native from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { AppThemeProvider, useAppTheme } from '@/theme/theme-context';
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

it('startsDarkOnLightDevice', () => {
  const scheme = jest.spyOn(Native, 'useColorScheme').mockReturnValue('light');
  const app = () => (
    <AppThemeProvider>
      <ThemeControls />
    </AppThemeProvider>
  );
  const { rerender } = render(app());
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
