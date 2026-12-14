import { act, render, screen } from '@testing-library/react-native';
import * as mockReact from 'react';
import { Text } from 'react-native';

import { WelcomeScene } from '@/components/auth/WelcomeScene';
import { NightSceneContext } from '@/components/garden/NightSceneContext';
import SkiaTreePreview from '@/components/garden/SkiaTreePreview';
import { getMonthlyTree } from '@/services/monthly-tree-service';
import FocusMonthScene from './FocusMonthScene';

let mockUser: string;
let mockWindEnabled: boolean;
jest.mock('@/context/display-preferences', () => ({
  useDisplayPreferences: () => ({ windEnabled: mockWindEnabled }),
}));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => mockReact.useEffect(effect, [effect]),
}));
jest.mock('@/context/auth-context', () => ({
  useAuth: () => ({ status: 'signedIn', profile: { id: mockUser, timeZoneId: 'Asia/Ho_Chi_Minh' } }),
}));
jest.mock('@/services/monthly-tree-service', () => ({ getMonthlyTree: jest.fn() }));
jest.mock('@/components/garden/SkiaTreePreview', () => ({ __esModule: true, default: jest.fn(() => null) }));
jest.mock('./ActiveGrowthTree', () => ({
  __esModule: true,
  default: ({ fallback }: { fallback: mockReact.ReactNode }) => fallback,
}));

const load = getMonthlyTree as jest.Mock;
const preview = jest.mocked(SkiaTreePreview);
const props = {
  sessionId: 'running', sceneHeight: 460, progress: 0.25, progressLabel: 'đã trôi 06:15',
  minute: Date.parse('2026-11-30T17:00:00Z') / 60_000,
};
const snapshot = {
  month: '2026-12', asOfDate: '2026-12-01', seed: '123', rulesVersion: 1,
  totalCredit: 240, totalSessions: 1, streak: null, streakIncomplete: true,
  items: [{ id: 'work', sessions: [{
    id: 'saved', localDate: '2026-12-01', status: 'valid', placement: 'pending',
    qualityScore: 0.8, taskType: 'Coding', flags: [],
  }] }],
};

beforeEach(() => {
  mockUser = 'user-a';
  mockWindEnabled = true;
  load.mockReset();
  preview.mockClear();
});

test('uses the profile month and keeps progress out of the saved tree across ticks', async () => {
  load.mockResolvedValue({ snapshot });
  const view = render(<FocusMonthScene {...props} />);
  expect(await screen.findByText('1 lá · 1 việc đang chờ')).toBeTruthy();
  expect(load).toHaveBeenCalledWith('user-a', '2026-12', expect.any(AbortSignal));
  const tree = preview.mock.calls[0][0];
  expect(tree.geometry.leaves.map(leaf => leaf.sessionId)).toEqual(['saved']);
  expect(tree.sessionQualities?.get('saved')).toBe(0.8);
  expect(screen.queryByText('Lá tạm')).toBeNull();
  expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 25 });

  view.rerender(<FocusMonthScene {...props} minute={props.minute + 1} progress={0.5} />);
  expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 50 });
  expect(load).toHaveBeenCalledTimes(1);
  expect(preview).toHaveBeenCalledTimes(1);
});

test('keeps the dashed leaf growing when textures fail without redrawing the scored tree', async () => {
  preview.mockImplementationOnce(({ fallback }) => <>{fallback}</>);
  load.mockResolvedValue({ snapshot });
  const view = render(<FocusMonthScene {...props} />);
  const leaf = await screen.findByTestId('temporary-leaf-fallback');
  const opacity = leaf.props.fillOpacity;
  view.rerender(<FocusMonthScene {...props} progress={0.8} />);
  expect(screen.getByTestId('temporary-leaf-fallback').props.fillOpacity).toBeGreaterThan(opacity);
  expect(preview).toHaveBeenCalledTimes(1);
  expect(load).toHaveBeenCalledTimes(1);
});

test('only shows the provisional leaf in the night window for a confirmed empty month', async () => {
  load.mockResolvedValue({ snapshot: { ...snapshot, totalSessions: 0, totalCredit: 0, items: [] } });
  const view = render(<FocusMonthScene {...props} progress={0} />);
  expect(await screen.findByText('Lá tạm · Chờ kết quả phiên')).toBeTruthy();
  expect(screen.getByRole('progressbar').props.accessibilityLabel).not.toMatch(/chưa có phiên/i);
  expect(screen.UNSAFE_getByType(WelcomeScene).props.temporaryProgress).toBe(0);
  const initial = screen.getByTestId('temporary-leaf-fallback').props.fillOpacity;
  view.rerender(<FocusMonthScene {...props} progress={0.8} />);
  expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 80 });
  expect(screen.getByTestId('temporary-leaf-fallback').props.fillOpacity).toBeGreaterThan(initial);
  expect(load).toHaveBeenCalledTimes(1);
  expect(preview).not.toHaveBeenCalled();
});

test('keeps one saved vine while the effective wind preference changes', async () => {
  function Wind() {
    const scene = mockReact.useContext(NightSceneContext);
    return <Text>{scene?.sceneMode === 'focus' && scene.windEnabled ? 'moving' : 'still'}</Text>;
  }
  preview.mockImplementationOnce(() => <Wind />);
  load.mockResolvedValue({ snapshot });
  const view = render(<FocusMonthScene {...props} />);
  expect(await screen.findByText('moving')).toBeTruthy();
  mockWindEnabled = false;
  view.rerender(<FocusMonthScene {...props} />);
  expect(screen.getByText('still')).toBeTruthy();
  expect(preview).toHaveBeenCalledTimes(1);
  expect(load).toHaveBeenCalledTimes(1);
});

test('drops an in-flight request on account switch even when its response arrives late', async () => {
  let complete!: (data: unknown) => void;
  load.mockReturnValueOnce(new Promise(resolve => { complete = resolve; })).mockRejectedValueOnce(new Error('offline'));
  const view = render(<FocusMonthScene {...props} />);
  const signal = load.mock.calls[0][2];
  mockUser = 'user-b';
  view.rerender(<FocusMonthScene {...props} />);
  expect(signal.aborted).toBe(true);
  await act(async () => { complete({ snapshot }); });
  expect(screen.getByText('Cây minh họa tạm')).toBeTruthy();
  expect(preview).not.toHaveBeenCalled();
});

test.each([{ rulesVersion: 2 }, { totalSessions: 101 }, { creditOverflow: true }, { totalCredit: '42' }, { totalCredit: Infinity },
  { items: [], totalSessions: 0, totalCredit: 0, partial: true },
  { items: [], totalSessions: 0, totalCredit: 0, unknownMonthCount: 1 },
])(
  'keeps progress when the month cannot be shown as individual leaves %j',
  async overrides => {
    load.mockResolvedValue({ snapshot: { ...snapshot, ...overrides } });
    render(<FocusMonthScene {...props} />);
    expect(await screen.findByText('Cây minh họa tạm')).toBeTruthy();
    expect(screen.getByTestId('temporary-leaf-fallback')).toBeTruthy();
    expect(screen.UNSAFE_queryByType(WelcomeScene)).toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 25 });
    expect(preview).not.toHaveBeenCalled();
  }
);
