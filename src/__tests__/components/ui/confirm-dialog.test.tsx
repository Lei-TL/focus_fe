import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

function Harness({
  loading = false,
  onConfirm = jest.fn(),
}: {
  loading?: boolean;
  onConfirm?: () => void;
}) {
  const [visible, setVisible] = useState(true);
  return (
    <ConfirmDialog
      cancelLabel="Hủy"
      confirmLabel="Xóa"
      destructive
      error="Công việc đã có phiên làm việc nên không thể xóa."
      loading={loading}
      message="Xóa việc này? Hành động này không hoàn tác được."
      onCancel={() => setVisible(false)}
      onConfirm={onConfirm}
      testIDPrefix="confirm"
      title="Xóa công việc"
      visible={visible}
    />
  );
}

describe('ConfirmDialog', () => {
  test('shows title, message and the pending action error', () => {
    render(<Harness />);

    expect(screen.getByText('Xóa công việc')).toBeTruthy();
    expect(screen.getByText(/không hoàn tác được/)).toBeTruthy();
    expect(screen.getByTestId('confirm-error')).toHaveTextContent(
      'Công việc đã có phiên làm việc nên không thể xóa.'
    );
  });

  test('cancels from the button and from the backdrop', () => {
    const onConfirm = jest.fn();
    const first = render(<Harness onConfirm={onConfirm} />);

    fireEvent.press(screen.getByTestId('confirm-cancel'));
    expect(screen.queryByTestId('confirm-dialog')).toBeNull();
    first.unmount();

    render(<Harness onConfirm={onConfirm} />);
    fireEvent.press(screen.getByTestId('confirm-backdrop', { includeHiddenElements: true }));
    expect(screen.queryByTestId('confirm-dialog')).toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('runs the confirmed action', () => {
    const onConfirm = jest.fn();
    render(<Harness onConfirm={onConfirm} />);

    fireEvent.press(screen.getByTestId('confirm-confirm'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('locks both actions and the backdrop while loading', () => {
    const onConfirm = jest.fn();
    render(<Harness loading onConfirm={onConfirm} />);

    fireEvent.press(screen.getByTestId('confirm-cancel'));
    fireEvent.press(screen.getByTestId('confirm-backdrop', { includeHiddenElements: true }));
    fireEvent.press(screen.getByTestId('confirm-confirm'));

    expect(screen.getByTestId('confirm-dialog')).toBeTruthy();
    expect(screen.getByTestId('confirm-confirm-loading')).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
