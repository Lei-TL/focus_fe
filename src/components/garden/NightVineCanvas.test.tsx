/* eslint-disable @typescript-eslint/no-require-imports */
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { generateMonthlyTree, type MonthlyTreeInput } from '@/domain/monthly-tree-engine';
import NightVineCanvas from './NightVineCanvas';

jest.mock('./use-safe-skia-image', () => ({ useSafeSkiaImage: () => ({ image: {}, failed: false }) }));
jest.mock('./TreeWind', () => {
  const { View } = require('react-native');
  return function MockTreeWind({ children }: { children: ReactNode }) {
    return <View testID="wind-layer">{children}</View>;
  };
});
jest.mock('@shopify/react-native-skia', () => {
  const { View } = require('react-native');
  return {
    // The Skia web shim only forwards children and style to its DOM node.
    Canvas: ({ children }: { children: ReactNode }) => <View testID="skia-web-canvas">{children}</View>,
    Group: View, Path: View, ColorMatrix: View, Image: View,
    DashPathEffect: View, Oval: View, LinearGradient: View, FilterMode: {}, MipmapMode: {},
    vec: (x: number, y: number) => ({ x, y }),
  };
});

const identity: MonthlyTreeInput = {
  seed: '52', month: '2026-11', asOfLocalDate: '2026-11-30', totalCredit: 86000, streak: 7, rulesVersion: 1,
  sessions: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((sessionId, i) => ({
    sessionId, workItemId: i === 6 ? 'single' : 'task', workItemTitle: 'Việc', localDate: '2026-11-01',
    placement: i < 4 ? 'pending' : 'branch', status: i < 2 ? 'cancelled' : 'valid',
    qualityScore: i < 2 ? null : 0.87, flags: [],
  })),
};
const props = { geometry: generateMonthlyTree(identity), identity, color: '#2cb5f1', sceneHeight: 580 };
const measure = () => fireEvent(screen.getByTestId('skia-tree-preview'), 'layout', { nativeEvent: { layout: { width: 360 } } });

test('the moving buttons open only their own sessions and remain accessible through the foreground', () => {
  const open = jest.fn();
  render(<NightVineCanvas {...props} groupedLeaves sceneMode="garden" onOpenSessions={open}
    workItemTitles={new Map([['task', 'Kiểm tra đăng nhập']])} />);
  measure();
  expect(screen.getByTestId('skia-tree-stage').props.accessible).toBe(false);
  const foreground = screen.getByTestId('night-vine-front');
  expect(foreground.props.pointerEvents).toBe('none');
  expect(within(foreground).getByTestId('skia-web-canvas')).toBeTruthy();
  const wind = within(screen.getByTestId('wind-layer'));
  expect(wind.getAllByRole('button')).toHaveLength(3);
  expect(wind.queryByText('1')).toBeNull();
  for (const [name, ids] of [
    [/2 phiên đã hủy, vùng chờ/, ['a', 'b']],
    [/2 phiên hợp lệ, vùng chờ/, ['c', 'd']],
    [/2 phiên hợp lệ, trên nhánh/, ['e', 'f']],
  ] as const) {
    const button = wind.getByRole('button', { name });
    expect(button).toHaveTextContent('2');
    expect(button.props.accessibilityLabel).toContain('Kiểm tra đăng nhập');
    fireEvent.press(button);
    expect(open).toHaveBeenLastCalledWith(ids);
  }
  expect(open).toHaveBeenCalledTimes(3);
});

test('buttons also work with wind off and never enter the focus timer or sparse scene', () => {
  const open = jest.fn();
  const view = render(<NightVineCanvas {...props} groupedLeaves sceneMode="garden" windEnabled={false} onOpenSessions={open} />);
  measure();
  expect(screen.queryByTestId('wind-layer')).toBeNull();
  fireEvent.press(screen.getByTestId('night-cluster-c'));
  expect(open).toHaveBeenCalledWith(['c', 'd']);
  view.rerender(<NightVineCanvas {...props} groupedLeaves sceneMode="focus" progress={0.5} />);
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  view.rerender(<NightVineCanvas {...props} sceneMode="garden" onOpenSessions={open} />);
  expect(screen.queryAllByRole('button')).toHaveLength(0);
  expect(screen.getByRole('image', { name: 'Cây leo của tháng' })).toBeTruthy();
});

test('one hundred sessions fit a single count with the complete lookup, including the last ID', () => {
  const open = jest.fn();
  const sessions = Array.from({ length: 100 }, (_, i) => ({ ...identity.sessions[2], sessionId: 's' + i }));
  const geometry = generateMonthlyTree({ ...identity, sessions });
  render(<NightVineCanvas {...props} geometry={geometry} groupedLeaves onOpenSessions={open} />);
  measure();
  const button = screen.getByRole('button', { name: /100 phiên hợp lệ, vùng chờ/ });
  expect(button).toHaveTextContent('100');
  fireEvent.press(button);
  expect(open).toHaveBeenCalledWith(sessions.map(item => item.sessionId).sort());
});

test('the first stage automatically groups thirteen leaves even without the dense garden flag', () => {
  const open = jest.fn();
  const sessions = Array.from({ length: 13 }, (_, i) => ({
    ...identity.sessions[2], sessionId: 's' + i, workItemId: i % 2 ? 'odd' : 'even',
  }));
  const geometry = generateMonthlyTree({ ...identity, sessions, totalCredit: 2400 });
  const stage = { ...props, geometry, groupedLeaves: false };
  const view = render(<NightVineCanvas {...stage} sceneMode="garden" onOpenSessions={open} />);
  measure();
  expect(screen.getAllByRole('button')).toHaveLength(2);
  fireEvent.press(screen.getByRole('button', { name: /7 phiên hợp lệ/ }));
  expect(open).toHaveBeenCalledWith(sessions.filter(s => s.workItemId === 'even').map(s => s.sessionId).sort());
  view.rerender(<NightVineCanvas {...stage} sceneMode="focus" progress={0.7} />);
  expect(screen.queryAllByRole('button')).toHaveLength(0);
});
