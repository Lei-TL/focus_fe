import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';

import SkiaLeafLegend from './SkiaLeafLegend';

it('explains all nine types and the neutral unknown style', () => {
  render(<SkiaLeafLegend />);
  fireEvent.press(screen.getByText('Xem chú giải loại lá'));
  for (const label of ['Phân tích', 'Thiết kế', 'Lập trình', 'Kiểm thử', 'Gỡ lỗi', 'Review mã', 'Tái cấu trúc', 'Tài liệu', 'Học tập', 'Chưa rõ']) {
    expect(screen.getByText(label)).toBeTruthy();
  }
  fireEvent.press(screen.getByText('Ẩn chú giải loại lá'));
  expect(screen.queryByText('Phân tích')).toBeNull();
});
