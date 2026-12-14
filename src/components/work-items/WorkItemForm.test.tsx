import type { ComponentProps } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Native from 'react-native';

import { WorkItemForm } from '@/components/work-items/WorkItemForm';
import { buildDeadlinePresets, emptyWorkItemFormValues } from '@/services/work-item-form';
import { AppThemeProvider } from '@/theme/theme-context';
import { darkColors, lightColors } from '@/theme/tokens';

afterEach(() => jest.restoreAllMocks());

function renderForm(overrides: Partial<ComponentProps<typeof WorkItemForm>> = {}) {
  const props: ComponentProps<typeof WorkItemForm> = {
    initialValues: { ...emptyWorkItemFormValues(), title: 'Việc' },
    mode: 'create',
    submitLabel: 'Lưu',
    submitting: false,
    onSubmit: jest.fn(),
    onCancel: jest.fn(),
    testIDPrefix: 'form',
    ...overrides,
  };
  return { props, ...render(<AppThemeProvider><WorkItemForm {...props} /></AppThemeProvider>) };
}

describe('WorkItemForm', () => {
  test('the form title, choice labels and errors follow a light device and return to dark mode', () => {
    jest.spyOn(Native, 'useColorScheme').mockReturnValue('light');
    const { props, rerender } = renderForm({ serverFieldErrors: { type: 'Kiểm tra loại việc.' } });
    const form = (mode: 'system' | 'dark') => (
      <AppThemeProvider mode={mode}>
        <WorkItemForm {...props} />
      </AppThemeProvider>
    );
    rerender(form('system'));
    for (const label of ['Tạo công việc', 'Loại công việc', 'Độ phức tạp']) {
      expect(screen.getByText(label)).toHaveStyle({ color: lightColors.text });
    }
    expect(screen.getByText('Kiểm tra loại việc.')).toHaveStyle({ color: lightColors.danger });
    rerender(form('dark'));
    expect(screen.getByText('Loại công việc')).toHaveStyle({ color: darkColors.text });
  });

  test('clears a server field error when the user edits that field', () => {
    renderForm({ serverFieldErrors: { title: 'Tiêu đề đã tồn tại.' } });

    expect(screen.getByText('Tiêu đề đã tồn tại.')).toBeTruthy();

    fireEvent.changeText(screen.getByTestId('form-title'), 'Tiêu đề khác');

    expect(screen.queryByText('Tiêu đề đã tồn tại.')).toBeNull();
  });

  test('keeps the deadline rule split between create and update', () => {
    const pastDeadline = '2020-01-01T10:00';

    const createProps = renderForm({
      initialValues: { ...emptyWorkItemFormValues(), title: 'Việc', deadline: pastDeadline },
      mode: 'create',
    }).props;
    fireEvent.press(screen.getByTestId('form-submit'));

    expect(createProps.onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/sau thời điểm hiện tại/)).toBeTruthy();

    screen.unmount();

    const updateProps = renderForm({
      initialValues: { ...emptyWorkItemFormValues(), title: 'Việc', deadline: pastDeadline },
      mode: 'update',
    }).props;
    fireEvent.press(screen.getByTestId('form-submit'));

    expect(updateProps.onSubmit).toHaveBeenCalledTimes(1);
  });

  test('buildDeadlinePresets always returns three distinct future timestamps across day, late night, and weekends', () => {
    const samples = [
      new Date(2026, 11, 14, 10, 0, 0), // Mon 10:00
      new Date(2026, 11, 14, 20, 0, 0), // Mon 20:00
      new Date(2026, 11, 14, 23, 30, 0), // Mon 23:30
      new Date(2026, 11, 12, 19, 0, 0), // Sat 19:00
      new Date(2026, 11, 13, 19, 0, 0), // Sun 19:00
    ];
    for (const now of samples) {
      const presets = buildDeadlinePresets(now);
      expect(presets).toHaveLength(3);
      const values = presets.map((p) => p.value);
      expect(new Set(values).size).toBe(3);
      for (const value of values) {
        expect(new Date(value).getTime()).toBeGreaterThan(now.getTime());
      }
    }
  });
});
