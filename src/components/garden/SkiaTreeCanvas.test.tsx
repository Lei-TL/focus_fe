/* eslint-disable @typescript-eslint/no-require-imports */
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { generateMonthlyTree, type MonthlyTreeInput } from '@/domain/monthly-tree-engine';
import SkiaTreeCanvas, { getVineViewport } from './SkiaTreeCanvas';
import { makeVineScene } from './vine-tree-scene';
import { petiolePath } from './skia-wood-paint';
import { leafOutlinePoints, TREE_LEAF_TYPES } from './skia-leaf-styles';
import { groupNearbyLeaves } from './skia-tree-scene';

let mockImage: object | null = {};
let mockImageFailed = false;
jest.mock('./use-safe-skia-image', () => ({ useSafeSkiaImage: () => ({ image: mockImage, failed: mockImageFailed }) }));
jest.mock('./TreeWind', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { __esModule: true, default: ({ children }: { children: React.ReactNode }) => React.createElement(View, { testID: 'wind-layer' }, children) };
});
jest.mock('@shopify/react-native-skia', () => {
  const React = require('react');
  const { View } = require('react-native');
  function host(testID: string) {
    return function SkiaMock({ children }: { children?: React.ReactNode }) { return React.createElement(View, { testID }, children); };
  }
  return {
    Blend: host('skia-shader-blend'),
    LinearGradient: (props: object) => React.createElement(View, { ...props, testID: 'skia-linear-gradient' }),
    Canvas: host('skia-canvas'), Group: host('skia-group'), Path: ({ path, strokeWidth, children }: { path: string; strokeWidth?: number; children?: React.ReactNode }) => React.createElement(View, { testID: 'skia-path', accessibilityLabel: path, accessibilityValue: { now: strokeWidth } }, children),
    Image: host('skia-image'), Oval: host('skia-oval'), DashPathEffect: host('skia-dash'),
    RadialGradient: host('skia-gradient'), BlendColor: ({ mode }: { mode: string }) => React.createElement(View, { testID: 'skia-blend', accessibilityLabel: mode }), ColorMatrix: ({ matrix }: { matrix: number[] }) => React.createElement(View, { testID: 'skia-matrix', accessibilityLabel: JSON.stringify(matrix) }),
    useImage: () => mockImage, vec: (x: number, y: number) => ({ x, y }),
  };
});

const input: MonthlyTreeInput = {
  seed: '123', month: '2026-10', asOfLocalDate: '2026-10-31', rulesVersion: 1, totalCredit: 18000, streak: 2,
  sessions: [
    { sessionId: 'a', workItemId: 'closed', workItemTitle: 'Closed', localDate: '2026-10-01', status: 'valid', qualityScore: 0.8, placement: 'branch', flags: [] },
    { sessionId: 'b', workItemId: 'open', workItemTitle: 'Open', localDate: '2026-10-02', status: 'valid', qualityScore: 0.3, placement: 'pending', flags: [] },
    { sessionId: 'c', workItemId: 'open', workItemTitle: 'Open', localDate: '2026-10-03', status: 'cancelled', qualityScore: null, placement: 'pending', flags: [] },
  ],
};

afterEach(() => { mockImage = {}; mockImageFailed = false; });

test.each([0, 18000, 28000, 80000, 205000])('fades sunlight inside the visible sky at %i credits', (totalCredit) => {
  const identity = { ...input, totalCredit };
  const width = 280;
  render(<SkiaTreeCanvas geometry={generateMonthlyTree(identity)} identity={identity} color="#287e9e" />);
  fireEvent(screen.getByTestId('skia-tree-preview'), 'layout', { nativeEvent: { layout: { width } } });

  const { scale, tx, ty } = getVineViewport(width, 'native');
  const trim = 400 - screen.getByTestId('skia-tree-stage').props.style.height;
  const fades = within(screen.getByTestId('skia-shader-blend')).getAllByTestId('skia-linear-gradient');
  const vertical = fades.find(node => node.props.start.x === node.props.end.x)!.props;
  const horizontal = fades.find(node => node.props.start.y === node.props.end.y)!.props;
  for (const { colors } of [vertical, horizontal]) {
    expect(colors[0]).toBe('#ffffff00');
    expect(colors).toContain('#ffffff');
    expect(colors[colors.length - 1]).toBe('#ffffff00');
  }
  expect(vertical.start.y * scale + ty).toBeGreaterThan(trim);
  expect(vertical.end.y).toBeLessThan(494);
  expect(horizontal.start.x * scale + tx).toBeGreaterThan(0);
  expect(horizontal.end.x * scale + tx).toBeLessThan(width);
});

test.each([240, 256, 280, 311])('keeps grouped real leaf silhouettes inside a %ipx native stage with wind margin', (width) => {
  const sessions = Array.from({ length: 40 }, (_, i) => ({ sessionId: `s${i}`, workItemId: `w${i}`, workItemTitle: 'x', localDate: '2026-10-01', status: 'valid' as const, qualityScore: 1, placement: 'branch' as const, flags: [] }));
  const identity = { ...input, seed: '19', totalCredit: 500000, streak: 0, sessions };
  const types = new Map(sessions.map((session, index) => [session.sessionId, TREE_LEAF_TYPES[index % TREE_LEAF_TYPES.length]]));
  const qualities = new Map(sessions.map(session => [session.sessionId, 1]));
  const scene = makeVineScene(generateMonthlyTree(identity), identity, types, qualities);
  const groups = groupNearbyLeaves(scene.leaves);
  const viewport = getVineViewport(width, 'native');
  for (const members of groups) {
    const representative = members[Math.floor(members.length / 2)];
    const radius = representative.radius * (members.length > 1 ? Math.min(1.9, 1 + 0.2 * Math.sqrt(members.length)) : 1);
    for (const point of leafOutlinePoints(representative.taskType, representative.quality, radius)) {
      const x = viewport.tx + viewport.scale * (representative.center.x + point.x * Math.cos(representative.angle) - point.y * Math.sin(representative.angle));
      expect(x).toBeGreaterThan(6); expect(x).toBeLessThan(width - 6);
    }
  }
});

test('renders exactly one sprite per real leaf when the image is ready', () => {
  render(<SkiaTreeCanvas geometry={generateMonthlyTree(input)} identity={input} color="#287e9e" />);
  fireEvent(screen.getByTestId('skia-tree-preview'), 'layout', { nativeEvent: { layout: { width: 320 } } });
  expect(screen.getAllByTestId('skia-blend').length + screen.getAllByTestId('skia-matrix').length).toBe(3);
  expect(screen.getAllByTestId('skia-image')).toHaveLength(3);
  expect(screen.getAllByTestId('skia-matrix')).toHaveLength(1);
  expect(screen.getAllByTestId('skia-matrix').every((node) => JSON.parse(node.props.accessibilityLabel).slice(15, 20).join(',') === '0,0,0,1,0')).toBe(true);
  expect(screen.getAllByTestId('skia-blend').every((node) => node.props.accessibilityLabel === 'modulate')).toBe(true);
  // Two waiting sessions share one group marker; there is no per-leaf dash.
  expect(screen.getAllByTestId('skia-dash')).toHaveLength(1);
});

test('keeps vector leaves when the image is unavailable', () => {
  mockImage = null;
  render(<SkiaTreeCanvas geometry={generateMonthlyTree(input)} identity={input} color="#287e9e" />);
  fireEvent(screen.getByTestId('skia-tree-preview'), 'layout', { nativeEvent: { layout: { width: 320 } } });
  expect(screen.queryByTestId('skia-image')).toBeNull();
  expect(screen.getAllByTestId('skia-path').length).toBeGreaterThanOrEqual(3);
});

test('reports failed leaf assets while keeping the vector fallback', () => {
  mockImage = null;
  mockImageFailed = true;
  render(<SkiaTreeCanvas geometry={generateMonthlyTree(input)} identity={input} color="#287e9e" />);
  fireEvent(screen.getByTestId('skia-tree-preview'), 'layout', { nativeEvent: { layout: { width: 320 } } });
  expect(screen.getByRole('image', { name: 'Cây leo của tháng' })).toBeTruthy();
  expect(screen.getByRole('alert', { name: /Một hình lá không tải được/ })).toBeTruthy();
  expect(screen.queryByTestId('skia-image')).toBeNull();
  expect(screen.getAllByTestId('skia-path').length).toBeGreaterThanOrEqual(3);
});

test('draws distinct folded, opening and open study silhouettes inside the existing wind layer', () => {
  const studyInput = { ...input, sessions: [...input.sessions, { ...input.sessions[0], sessionId: 'd', workItemId: 'another' }] };
  const qualities = new Map([['a', 0.8], ['b', 0], ['d', 0.35]]);
  render(<SkiaTreeCanvas geometry={generateMonthlyTree(studyInput)} identity={studyInput} color="#287e9e" sessionQualities={qualities} />);
  fireEvent(screen.getByTestId('skia-tree-preview'), 'layout', { nativeEvent: { layout: { width: 320 } } });
  const paths = within(screen.getByTestId('wind-layer')).getAllByTestId('skia-path').map(node => node.props.accessibilityLabel);
  expect(paths.some(path => path.startsWith('M0 0 C12 -12 19 -26'))).toBe(true);
  expect(paths.some(path => path.startsWith('M0 0 C10 -6 20 -31'))).toBe(true);
  expect(paths.some(path => path.startsWith('M0 0 C12 -10 25 -40'))).toBe(true);
  expect(screen.queryByTestId('skia-blend')).toBeNull();
  expect(screen.getAllByTestId('skia-matrix')).toHaveLength(1);
});

test('paints the support, connected vines and each session petiole', () => {
  const geometry = generateMonthlyTree({ ...input, totalCredit: 28000 });
  const scene = makeVineScene(geometry, input);
  render(<SkiaTreeCanvas geometry={geometry} identity={input} color="#287e9e" />);
  fireEvent(screen.getByTestId('skia-tree-preview'), 'layout', { nativeEvent: { layout: { width: 320 } } });
  const paths = new Set(screen.getAllByTestId('skia-path').map(node => node.props.accessibilityLabel));
  expect(paths.has(scene.frame)).toBe(true);
  expect(paths.has(scene.axis)).toBe(true);
  const windPaths = within(screen.getByTestId('wind-layer')).getAllByTestId('skia-path').map(node => node.props.accessibilityLabel);
  expect(windPaths).toContain(scene.axis);
  expect(windPaths).not.toContain(scene.frame);
  expect(windPaths).not.toContain('M 145 478 Q 195 490 245 478 L 236 514 Q 195 523 154 514 Z');
  const mainAxis = within(screen.getByTestId('wind-layer')).getAllByTestId('skia-path').find(node => node.props.accessibilityLabel === scene.axisBody);
  expect(mainAxis?.props.accessibilityValue.now).toBe(scene.axisWidth);
  const tip = within(screen.getByTestId('wind-layer')).getAllByTestId('skia-path').find(node => node.props.accessibilityLabel === scene.axisTip);
  expect(tip?.props.accessibilityValue.now).toBe(scene.axisWidth * 0.65);
  expect(scene.stems.some(stem => stem.pending)).toBe(true);
  expect(scene.stems.some(stem => !stem.pending)).toBe(true);
  for (const stem of scene.stems) expect(paths.has(stem.path)).toBe(true);
  for (const leaf of scene.leaves) expect(paths.has(petiolePath(leaf))).toBe(true);
});

test('crops upper space for a young vine while drawing the same size pot', () => {
  const young = generateMonthlyTree({ ...input, totalCredit: 0 });
  const mature = generateMonthlyTree({ ...input, totalCredit: 205000 });
  const preview = render(<SkiaTreeCanvas geometry={young} identity={input} color="#287e9e" />);
  fireEvent(screen.getByTestId('skia-tree-preview'), 'layout', { nativeEvent: { layout: { width: 356 } } });
  expect(screen.getByTestId('skia-tree-stage').props.style.height).toBeLessThan(300);
  const pot = screen.getAllByTestId('skia-path').find(node => node.props.accessibilityLabel.startsWith('M 145 478'));
  expect(pot).toBeDefined();
  preview.rerender(<SkiaTreeCanvas geometry={mature} identity={input} color="#287e9e" />);
  expect(screen.getByTestId('skia-tree-stage')).toHaveStyle({ height: 400 });
  expect(screen.getAllByTestId('skia-path').some(node => node.props.accessibilityLabel === pot?.props.accessibilityLabel)).toBe(true);
});
