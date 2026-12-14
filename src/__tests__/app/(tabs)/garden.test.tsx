import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as mockReact from 'react';
import { AccessibilityInfo, Platform, View as mockView } from 'react-native';
import GardenScreen from '@/app/(tabs)/garden';
import { DisplayPreferencesProvider } from '@/context/display-preferences';
import { defaultPreferences, savePreferences } from '@/services/display-preferences';
import { getMonthlyTree, peekMonthlyTree } from '@/services/monthly-tree-service';
import { generateMonthlyTree } from '@/domain/monthly-tree-engine';
import { toTreeInput } from '@/services/monthly-tree-view';
import GardenTreeScene from '@/components/garden/GardenTreeScene';
import { makeSkiaScene } from '@/components/garden/skia-tree-scene';
import { petiolePath } from '@/components/garden/skia-wood-paint';
import { leafRadius } from '@/components/garden/garden-tree-scene-paint';
import { makeNightVine } from '@/components/garden/night-vine-geometry';
import type { SkiaTreePreviewProps } from '@/components/garden/SkiaTreePreview';

let mockAuth: { status: string; profile: { id: string; timeZoneId: string } | null };
let mockSessionKind: 'idle' | 'active';
let mockFocus: (() => void | (() => void)) | null = null;
let mockBlur: (() => void) | undefined;
let mockParams: { month?: string | string[] };
const mockPush = jest.fn();
const mockScrollTo = jest.fn();
const mockPreview = jest.fn();
let mockSkiaUnavailable = false;
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useLocalSearchParams: () => mockParams, useFocusEffect: (effect: () => void | (() => void)) => {
  mockReact.useEffect(() => { mockFocus = effect; const cleanup = effect(); mockBlur = typeof cleanup === 'function' ? cleanup : undefined; return mockBlur; }, [effect]);
} }));
jest.mock('react-native/Libraries/Components/ScrollView/ScrollView', () => {
  const ScrollView = jest.requireActual('react-native/Libraries/Components/ScrollView/ScrollView').default;
  return { __esModule: true, default: mockReact.forwardRef<unknown, mockReact.ComponentProps<typeof import('react-native').ScrollView>>((props, ref) => {
    mockReact.useImperativeHandle(ref, () => ({ scrollTo: mockScrollTo }));
    return mockReact.createElement(ScrollView, props);
  }) };
});
jest.mock('@/context/auth-context', () => ({ useAuth: () => mockAuth }));
jest.mock('@/context/session-context', () => ({ useSession: () => ({ state: { kind: mockSessionKind } }) }));
jest.mock('@/services/monthly-tree-service', () => ({ getMonthlyTree: jest.fn(), clearMonthlyTreeCache: jest.fn(), peekMonthlyTree: jest.fn() }));
jest.mock('@/components/layout/Screen', () => ({ Screen: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('@/components/garden/SkiaTreePreview', () => {
  const { NightSceneContext } = jest.requireActual('@/components/garden/NightSceneContext');
  function Preview(props: SkiaTreePreviewProps) {
    mockPreview(props, mockReact.useContext(NightSceneContext));
    return mockSkiaUnavailable ? props.fallback : mockReact.createElement(mockView, { testID: 'skia-preview-test' });
  }
  return { __esModule: true, default: Preview };
});
const load = getMonthlyTree as jest.Mock;
const peek = peekMonthlyTree as jest.Mock;

const result = { cached: false, loadedAt: Date.now(), snapshot: { month: '2026-11', asOfDate: '2026-11-26', seed: '123', rulesVersion: 1, revision: '1', partial: false, unknownMonthCount: 0, totalCredit: 0, creditOverflow: false, streak: null, streakIncomplete: true, nextCursor: null, totalSessions: 0, materialized: true, creditedByType: [], validCount: 0, cancelledCount: 0, pendingCount: 0, branchCount: 0, items: [] } };
beforeEach(() => {
  mockSessionKind = 'idle';
  mockAuth = { status: 'signedIn', profile: { id: 'user-a', timeZoneId: 'Asia/Ho_Chi_Minh' } };
  mockParams = {};
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-11-26T05:00:00Z'));
  load.mockReset();
  peek.mockReset();
  mockPush.mockClear();
  mockScrollTo.mockClear();
  mockPreview.mockClear();
  mockSkiaUnavailable = false;
});
afterEach(() => jest.useRealTimers());

test('opens a separate lookup for the selected month and restores the overview on back', async () => {
  const earlier = { ...result, snapshot: { ...result.snapshot, month: '2026-10', asOfDate: '2026-10-31', totalSessions: 1 } };
  const previousMonth = Promise.resolve(earlier);
  load.mockResolvedValueOnce(result).mockReturnValueOnce(previousMonth).mockResolvedValueOnce(earlier);
  peek.mockReturnValue(earlier);
  render(<GardenScreen />);
  await act(async () => { await Promise.resolve(); });
  expect(screen.queryByRole('button', { name: 'Xem phiên tháng này' })).toBeNull();
  await act(async () => {
    fireEvent.press(screen.getByLabelText('Tháng trước'));
    await previousMonth;
  });
  const open = screen.getByRole('button', { name: 'Xem phiên tháng này' });
  fireEvent.press(screen.getByRole('button', { name: 'Cách đọc cây' }));
  // Dispatch the native scroll callback directly. RNTL's touch responder
  // filter can suppress fireEvent.scroll on the real ScrollView test host.
  act(() => screen.getByTestId('garden-scroll').props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 144 } } }));
  fireEvent.press(open);
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-10' } });
  expect(mockPush).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Công việc trong tháng')).toBeNull();
  expect(screen.queryAllByTestId(/^session-entry-/)).toHaveLength(0);
  act(() => { mockBlur?.(); mockFocus?.(); jest.advanceTimersByTime(32); });
  expect(load).toHaveBeenCalledTimes(2);
  expect(mockScrollTo).toHaveBeenCalledWith({ y: 144, animated: false });
  expect(screen.getByText(/Tháng 10.*2026/)).toBeTruthy();
  expect(screen.getByText('Cây cao dần theo tăng trưởng tích lũy của tháng.')).toBeTruthy();
  await act(async () => { mockBlur?.(); mockFocus?.(); });
  expect(load).toHaveBeenCalledTimes(3);
});

test('checks access again when lookup has invalidated the overview cache', async () => {
  const first = { ...result, snapshot: { ...result.snapshot, totalSessions: 1 } };
  load.mockResolvedValueOnce(first).mockRejectedValueOnce({ response: { status: 403 } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Xem phiên tháng này' }));
  await act(async () => { mockBlur?.(); mockFocus?.(); });
  expect(load).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('button', { name: 'Xem phiên tháng này' })).toBeNull();
  expect(screen.getByText('Không tải được dữ liệu cây tháng này.')).toBeTruthy();
});

test.each([
  ['2026-10', '2026-10'],
  ['2026-13', '2026-11'],
  [['2026-10', '2026-09'], '2026-11'],
] as const)('initializes from an unambiguous month parameter %s', async (month, expected) => {
  mockParams = { month: typeof month === 'string' ? month : [...month] };
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, month: expected } });
  render(<GardenScreen />);
  await act(async () => { await Promise.resolve(); });
  expect(load).toHaveBeenCalledWith('user-a', expected, expect.any(AbortSignal));
});

test('does not present aggregate growth credit as credited time', async () => {
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 120, totalCredit: 86400, snapshotToken: 'token', clusters: [{ id: 'g', status: 'valid', placement: 'branch', count: 120 }] } });
  render(<GardenScreen />);
  expect(await screen.findByText('120 phiên · Chưa đủ dữ liệu về thời gian được cộng')).toBeTruthy();
});

test('uses credited seconds, not growth credit, for a materialized month', async () => {
  const session = { id: 'credit', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.5, creditedSeconds: 1800, growthDelta: 1200, flags: [] };
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 1, totalCredit: 1200, items: [{ id: 'work', title: 'Việc', sessions: [session] }] } });
  render(<GardenScreen />);
  expect(await screen.findByText('1 phiên · 0g 30p được cộng')).toBeTruthy();
});

test('shows missing credited time instead of a zero for an unscored cancelled session', async () => {
  const session = { id: 'cancelled', localDate: '2026-11-02', status: 'cancelled', placement: 'pending', qualityScore: null, creditedSeconds: 0, growthDelta: 0, flags: [] };
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 1, items: [{ id: 'work', title: 'Việc', sessions: [session] }] } });
  render(<GardenScreen />);
  expect(await screen.findByText('1 phiên · Chưa đủ dữ liệu về thời gian được cộng')).toBeTruthy();
});

test.each(['android', 'ios'] as const)('defaults to the vine on %s and can switch to the interactive SVG', async (platform) => {
  const previous = Platform.OS; Platform.OS = platform;
  try {
    const session = { id: 'preview', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] };
    load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 1, items: [{ id: 'work', title: 'Việc', sessions: [session] }] } });
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('skia-preview-test')).toBeTruthy();
    expect(screen.queryByTestId('garden-tree-scene')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Trở lại cây tương tác' }));
    expect(screen.getByTestId('garden-tree-scene')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Xem cây leo' }));
    expect(screen.getByTestId('skia-preview-test')).toBeTruthy();
  } finally { Platform.OS = previous; }
});

test('renders the vine as the main tree for an eligible month on web', async () => {
  const previous = Platform.OS;
  const motion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  Platform.OS = 'web';
  try {
    const session = { id: 'preview', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] };
    load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 1, items: [{ id: 'work', title: 'Việc', sessions: [session] }] } });
    // Flush the resolved snapshot inside act instead of making findBy wait
    // through Jest's fake-timer polling while the tree is mounting.
    const view = () => <DisplayPreferencesProvider userId="user-a"><GardenScreen /></DisplayPreferencesProvider>;
    const app = render(view());
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('skia-preview-test')).toBeTruthy();
    expect(screen.queryByTestId('garden-tree-scene')).toBeNull();
    expect(screen.queryByLabelText('Xem thử cây Skia')).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Gió' })).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
    app.unmount();
    await savePreferences('user-a', { ...defaultPreferences, reduceMotion: true });
    render(view());
    await act(async () => { await Promise.resolve(); });
    expect(mockPreview.mock.lastCall?.[1]?.windEnabled).toBe(false);
  } finally {
    motion.mockRestore();
    Platform.OS = previous;
  }
});

test.each([11, 40, 41, 56, 100])('keeps the night vine and all %i sessions accessible on web', async (count) => {
  const previous = Platform.OS;
  Platform.OS = 'web';
  try {
    const sessions = Array.from({ length: count }, (_, index) => ({ id: `dense-${index}`, localDate: '2026-11-02', status: 'valid', placement: 'pending', qualityScore: 0, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 0, growthDelta: 0, taskType: 'Coding', flags: [] }));
    load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: count, totalCredit: 0, items: [{ id: 'work', title: 'Việc', sessions }] } });
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('skia-preview-test')).toBeTruthy();
    expect(screen.queryByTestId('garden-tree-scene')).toBeNull();
    expect(screen.queryByLabelText('Xem thử cây Skia')).toBeNull();
    const [preview, scene] = mockPreview.mock.lastCall!;
    expect(preview.groupedLeaves).toBe(count > 40);
    expect(preview.geometry.leaves).toHaveLength(count);
    expect(scene).toEqual(expect.objectContaining({ sceneMode: 'garden', onOpenSessions: expect.any(Function) }));
    expect(scene.workItemTitles.get('work')).toBe('Việc');
    expect(screen.queryAllByTestId(/^session-entry-dense-/)).toHaveLength(0);
    fireEvent.press(screen.getByRole('button', { name: 'Xem phiên tháng này' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11' } });
    expect(screen.queryAllByTestId(/^session-entry-dense-/)).toHaveLength(0);
  } finally { Platform.OS = previous; }
});

function monthWithGroups(workCount: number, perWork: number, placement: 'branch' | 'pending', month = '2026-11') {
  const items = Array.from({ length: workCount }, (_, work) => ({
    id: `work-${work}`, title: `Việc ${work}`,
    sessions: Array.from({ length: perWork }, (_, index) => ({
      id: `session-${work}-${index}`, localDate: `${month}-02`, status: 'valid', placement, qualityScore: 0.8,
      grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [],
    })),
  }));
  return { ...result, snapshot: { ...result.snapshot, month, asOfDate: `${month}-26`, totalSessions: workCount * perWork, totalCredit: 50000, items } };
}

test('opens only the chosen night leaf members in the selected month and restores the same scroll position', async () => {
  const previous = Platform.OS;
  Platform.OS = 'web';
  try {
    jest.setSystemTime(new Date('2026-12-02T05:00:00Z'));
    mockParams = { month: '2026-11' };
    const data = monthWithGroups(7, 8, 'branch');
    const sessions = data.snapshot.items[1].sessions;
    sessions[0].status = 'cancelled';
    sessions[1].status = 'cancelled';
    sessions[2].status = 'invalid';
    sessions[3].status = 'unknown';
    load.mockResolvedValue(data);
    peek.mockReturnValue(data);
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('skia-preview-test')).toBeTruthy();
    const [preview, scene] = mockPreview.mock.lastCall!;
    const { leaves } = makeNightVine(preview.geometry, preview.identity, preview.sessionTypes, preview.sessionQualities, preview.groupedLeaves);
    expect(leaves.flatMap(leaf => leaf.memberIds)).toHaveLength(54);
    const cancelled = leaves.find(leaf => leaf.kind === 'withered')!;
    expect(cancelled.memberIds).toEqual(['session-1-0', 'session-1-1']);
    act(() => screen.getByTestId('garden-scroll').props.onScroll({ nativeEvent: { contentOffset: { x: 0, y: 84 } } }));
    act(() => scene.onOpenSessions(cancelled.memberIds));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/garden-sessions', params: { month: '2026-11', sessionIds: '["session-1-0","session-1-1"]' },
    });
    act(() => { mockBlur?.(); mockFocus?.(); jest.advanceTimersByTime(32); });
    expect(load).toHaveBeenCalledTimes(1);
    expect(mockScrollTo).toHaveBeenCalledWith({ y: 84, animated: false });
    fireEvent.press(screen.getByLabelText('Cách đọc cây'));
    expect(screen.getByText(/Số trên cụm/)).toBeTruthy();
    expect(screen.queryByText(/nhiều công việc/)).toBeNull();
  } finally { Platform.OS = previous; }
});

test.each([4, 5])('uses grouped night leaves only above four pending work items (%i)', async (count) => {
  const previous = Platform.OS;
  Platform.OS = 'web';
  try {
    load.mockResolvedValue(monthWithGroups(count, 2, 'pending'));
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('skia-preview-test')).toBeTruthy();
    expect(mockPreview.mock.lastCall![0].groupedLeaves).toBe(count > 4);
    fireEvent.press(screen.getByLabelText('Cách đọc cây'));
    expect(!!screen.queryByText(/Số trên cụm/)).toBe(count > 4);
  } finally { Platform.OS = previous; }
});

test.each([40, 41])('allows a grouped night vine up to 40 distinct groups (%i)', async (count) => {
  const previous = Platform.OS;
  Platform.OS = 'web';
  try {
    load.mockResolvedValue(monthWithGroups(count, 2, 'branch'));
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(!!screen.queryByTestId('skia-preview-test')).toBe(count === 40);
    expect(!!screen.queryByTestId('monthly-tree-geometry')).toBe(count === 41);
    expect(screen.getByText('Xem phiên tháng này')).toBeTruthy();
  } finally { Platform.OS = previous; }
});

test('explains the five-job SVG total only while the fallback is visible on web', async () => {
  const previous = Platform.OS;
  Platform.OS = 'web';
  mockSkiaUnavailable = true;
  try {
    load.mockResolvedValueOnce(monthWithGroups(5, 1, 'pending'))
      .mockResolvedValueOnce(monthWithGroups(5, 1, 'pending', '2026-12'));
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByLabelText('Các cụm gần nhau, 5 phiên')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Cách đọc cây'));
    expect(screen.getAllByText(/Số trên cụm/)).toHaveLength(1);
    expect(screen.getAllByText(/nhiều công việc/)).toHaveLength(1);

    mockSkiaUnavailable = false;
    await act(async () => { fireEvent.press(screen.getByLabelText('Tháng sau')); });
    expect(screen.getByTestId('skia-preview-test')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Cách đọc cây'));
    expect(screen.getByText(/Cây cao dần/)).toBeTruthy();
    expect(screen.queryByText(/Số trên cụm/)).toBeNull();
    expect(screen.queryByText(/nhiều công việc/)).toBeNull();
  } finally { Platform.OS = previous; }
});

test('falls back to an accessible local group on web if Skia cannot load', async () => {
  const previous = Platform.OS;
  Platform.OS = 'web';
  mockSkiaUnavailable = true;
  try {
    const data = monthWithGroups(1, 41, 'pending');
    load.mockResolvedValue(data);
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(mockPreview).toHaveBeenCalled();
    expect(screen.getByTestId('monthly-tree-geometry')).toBeTruthy();
    const group = screen.getByLabelText('Nhóm 41 phiên hợp lệ, Việc 0, vùng chờ');
    expect(group.props.tabIndex).toBe(0);
    fireEvent(group, 'keyDown', { key: 'Enter', preventDefault: jest.fn() });
    const ids = data.snapshot.items[0].sessions.map(session => session.id).sort();
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11', sessionIds: JSON.stringify(ids) } });
  } finally { Platform.OS = previous; }
});

test.each(['android', 'ios'] as const)('defaults to the grouped vine on %s and can switch to the dense SVG', async (platform) => {
  const previous = Platform.OS;
  Platform.OS = platform;
  try {
    load.mockResolvedValue(monthWithGroups(7, 8, 'branch'));
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('skia-preview-test')).toBeTruthy();
    expect(mockPreview.mock.lastCall![0].groupedLeaves).toBe(true);
    expect(screen.queryByTestId('monthly-tree-geometry')).toBeNull();
    fireEvent.press(screen.getByText('Trở lại cây tương tác'));
    expect(screen.getByTestId('monthly-tree-geometry')).toBeTruthy();
    fireEvent.press(screen.getByText('Xem cây leo'));
    expect(screen.getByTestId('skia-preview-test')).toBeTruthy();
  } finally { Platform.OS = previous; }
});

test.each(['more', null])('does not render an incomplete 56-session page as a full garden (cursor %s)', async (nextCursor) => {
  const previous = Platform.OS;
  Platform.OS = 'web';
  try {
    const { snapshot } = monthWithGroups(1, 41, 'pending');
    load.mockResolvedValue({ ...result, snapshot: { ...snapshot, totalSessions: 56, nextCursor } });
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByTestId('skia-preview-test')).toBeNull();
    expect(screen.queryByLabelText(/Nhóm 41/)).toBeNull();
    expect(screen.getByText('Đã tải 41 / 56 phiên của tháng.')).toBeTruthy();
    fireEvent.press(screen.getByText('Xem phiên tháng này'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11' } });
  } finally { Platform.OS = previous; }
});

test('uses the server cluster on web for 101 sessions even with 100 real first-page leaves', async () => {
  const previous = Platform.OS;
  Platform.OS = 'web';
  try {
    const { snapshot } = monthWithGroups(5, 20, 'branch');
    load.mockResolvedValue({ ...result, snapshot: {
      ...snapshot, totalSessions: 101, nextCursor: 'more', snapshotToken: 'private',
      clusters: [{ id: 'server', status: 'valid', placement: 'branch', count: 101 }],
    } });
    render(<GardenScreen />);
    await act(async () => { await Promise.resolve(); });
    expect(mockPreview).not.toHaveBeenCalled();
    expect(screen.queryAllByTestId(/^monthly-tree-group-/)).toHaveLength(0);
    const group = screen.getByLabelText('Cụm 101 phiên hợp lệ, trên nhánh, có thể gồm nhiều công việc, trên cây');
    fireEvent(group, 'keyDown', { key: 'Enter', preventDefault: jest.fn() });
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11', clusterId: 'server' } });
  } finally { Platform.OS = previous; }
});

test('renders the SVG crown scene for a small month with valid, cancelled and waiting leaves', async () => {
  const build = (id: string, status: string, placement: string) => ({ id, workItemTitleAtScoring: 'Việc A', localDate: '2026-11-02', status, placement, qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] });
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 3, items: [
    { id: 'one', title: 'Việc một', sessions: [build('branch', 'valid', 'branch')] },
    { id: 'two', title: 'Việc hai', sessions: [build('waiting', 'valid', 'pending')] },
    { id: 'three', title: 'Việc ba', sessions: [build('cancelled', 'cancelled', 'pending')] },
  ] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  expect(screen.getByTestId('garden-tree-scene')).toBeTruthy();
  expect(screen.getByTestId('garden-tree-leaf-branch')).toBeTruthy();
  expect(screen.getByTestId('garden-tree-leaf-waiting')).toBeTruthy();
  expect(screen.getByTestId('garden-tree-leaf-cancelled')).toBeTruthy();
  expect(screen.getByTestId('garden-tree-waiting-two')).toBeTruthy();
  expect(screen.queryByTestId('monthly-tree-geometry')).toBeNull();
});

test('opens pending sessions when the waiting marker is selected', async () => {
  const build = (id: string, placement: string) => ({ id, localDate: '2026-11-02', status: 'valid', placement, qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] });
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 2, items: [{ id: 'work', title: 'Việc', sessions: [build('closed', 'branch'), build('waiting', 'pending')] }] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  fireEvent.press(screen.getByTestId('garden-tree-waiting-work'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11', workItemId: 'work', placement: 'pending' } });
});

test.each([
  [40, 0, true], [41, 0, false],
  [0, 40, true], [0, 41, false],
  [20, 20, true], [20, 21, false],
])('uses the SVG crown for up to 40 leaves (%i branch and %i waiting sessions)', async (branchCount, waitingCount, allowed) => {
  const makeSession = (placement: 'branch' | 'pending', i: number) => ({
    id: `${placement}-session-${i}`, localDate: '2026-11-02', status: 'valid', placement, qualityScore: 0.75, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 225, taskType: 'Coding', flags: [],
  });
  const items = [
    { id: 'closed', title: 'Việc đã đóng', sessions: Array.from({ length: branchCount }, (_, i) => makeSession('branch', i)) },
    { id: 'open', title: 'Việc đang mở', sessions: Array.from({ length: waitingCount }, (_, i) => makeSession('pending', i)) },
  ];
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: branchCount + waitingCount, items } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  if (allowed) {
    expect(screen.getByTestId('garden-tree-scene')).toBeTruthy();
    expect(screen.queryByTestId('monthly-tree-geometry')).toBeNull();
  } else {
    expect(screen.getByTestId('monthly-tree-geometry')).toBeTruthy();
    expect(screen.queryByTestId('garden-tree-scene')).toBeNull();
  }
});

test('falls back to the legacy tree when more than four work items are waiting', async () => {
  const items = Array.from({ length: 5 }, (_, i) => ({
    id: `pending-work-${i}`, title: `Công việc ${i}`,
    sessions: [{ id: `pending-session-${i}`, localDate: '2026-11-02', status: 'valid', placement: 'pending', qualityScore: 0.75, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 225, taskType: 'Coding', flags: [] }],
  }));
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 5, items } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  expect(screen.getByTestId('monthly-tree-geometry')).toBeTruthy();
  expect(screen.queryByTestId('garden-tree-scene')).toBeNull();
  expect(screen.getByRole('button', { name: 'Xem phiên tháng này' })).toBeTruthy();
});

test('counts cancelled leaves but not invalid or unknown sessions for the crown limit', async () => {
  const makeSession = (status: 'valid' | 'cancelled' | 'invalid' | 'unknown', i: number) => ({
    id: `${status}-${i}`, localDate: '2026-11-02', status, placement: 'pending', qualityScore: status === 'valid' ? 0.75 : null, grossSeconds: 300, effectiveSeconds: 0, creditedSeconds: 0, growthDelta: 0, taskType: 'Coding', flags: [],
  });
  const sessions = [
    ...Array.from({ length: 39 }, (_, i) => makeSession('valid', i)),
    makeSession('cancelled', 0),
    ...Array.from({ length: 6 }, (_, i) => makeSession('invalid', i)),
    ...Array.from({ length: 6 }, (_, i) => makeSession('unknown', i)),
  ];
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: sessions.length, items: [{ id: 'open', title: 'Việc đang mở', sessions }] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  expect(screen.getByTestId('garden-tree-scene')).toBeTruthy();
  expect(screen.getByText(/^52 phiên/)).toBeTruthy();
});

test('summarises monthly sessions and credited time and keeps the tree guide collapsed', async () => {
  const build = (id: string, creditedSeconds: number) => ({ id, workItemTitleAtScoring: 'Việc', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: creditedSeconds, effectiveSeconds: creditedSeconds, creditedSeconds, growthDelta: 240, taskType: 'Coding', flags: [] });
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 3, totalCredit: 5400, items: [
    { id: 'one', title: 'Việc một', sessions: [build('a', 3600), build('b', 1800)] },
    { id: 'two', title: 'Việc hai', sessions: [build('c', 0)] },
  ] } });
  render(<GardenScreen />);
  expect(await screen.findByText('3 phiên · 1g 30p được cộng')).toBeTruthy();
  const guide = screen.getByRole('button', { name: 'Cách đọc cây' });
  expect(guide.props.accessibilityState).toMatchObject({ expanded: false });
  expect(screen.queryByText(/Lá lớn hơn/)).toBeNull();
  fireEvent.press(guide);
  expect(screen.getByText(/Lá lớn hơn/)).toBeTruthy();
});

test('explains that an unmaterialized empty tree has not been fixed yet', async () => {
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, materialized: false } });
  render(<GardenScreen />);
  expect(await screen.findByText('Cây cơ sở chưa được lưu hoặc cố định cho tháng này.')).toBeTruthy();
  expect(screen.getByText('Tháng này chưa có phiên tập trung')).toBeTruthy();
});

test('keeps the pot empty and hides the new session action while the first timer is collapsed', async () => {
  load.mockResolvedValue(result);
  mockSessionKind = 'active';
  const view = render(<GardenScreen />);
  expect(await screen.findByTestId('garden-empty-pot')).toBeTruthy();
  expect(screen.getByText('Hoàn thành phiên đang chạy để xem kết quả ở đây.')).toBeTruthy();
  expect(screen.queryByText('Tháng này chưa có phiên tập trung')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Chọn việc để tập trung' })).toBeNull();
  mockSessionKind = 'idle';
  view.rerender(<GardenScreen />);
  expect(screen.getByText('Tháng này chưa có phiên tập trung')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Chọn việc để tập trung' })).toBeTruthy();
  expect(load).toHaveBeenCalledTimes(1);
});

test('does not refer to the running session in an earlier empty month', async () => {
  mockSessionKind = 'active';
  mockParams = { month: '2026-10' };
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, month: '2026-10', asOfDate: '2026-10-31' } });
  render(<GardenScreen />);
  expect(await screen.findByText('Tháng này chưa có phiên tập trung')).toBeTruthy();
  expect(screen.queryByText(/phiên đang chạy/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Chọn việc để tập trung' })).toBeNull();
});

test('renders real empty state instead of mock achievements and can navigate months', async () => {
  load.mockResolvedValue(result);
  render(<GardenScreen />);
  await screen.findByText('Tháng này chưa có phiên tập trung');
  expect(screen.queryByText('Dữ liệu mẫu')).toBeNull();
  expect(screen.getByTestId('garden-empty-pot')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Chọn việc để tập trung' }));
  expect(mockPush).toHaveBeenCalledWith('/focus');
  fireEvent.press(screen.getByLabelText('Tháng trước'));
  await waitFor(() => expect(load).toHaveBeenCalledWith('user-a', '2026-10', expect.anything()));
  expect(screen.queryByRole('button', { name: 'Chọn việc để tập trung' })).toBeNull();
});

test.each([
  { partial: true },
  { unknownMonthCount: 1 },
  { rulesVersion: 2 },
  { totalSessions: 1, cancelledCount: 1 },
])('does not invite a first session for an unconfirmed empty month %j', async patch => {
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, ...patch } });
  render(<GardenScreen />);
  await act(async () => { await Promise.resolve(); });
  expect(screen.queryByTestId('garden-empty-pot')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Chọn việc để tập trung' })).toBeNull();
});

test('displays offline cache timestamp and never calls empty data on request error', async () => {
  load.mockResolvedValue({ ...result, cached: true });
  render(<GardenScreen />);
  await screen.findByText(/Dữ liệu lần cuối đã tải/);
});

test('explains the empty-month quota instead of treating it as a network outage', async () => {
  load.mockRejectedValue({ response: { status: 429, data: { code: 'TREE_EMPTY_MONTH_QUOTA' } } });
  render(<GardenScreen />);
  expect(await screen.findByText(/Đã đạt giới hạn cây tháng trống/)).toBeTruthy();
  expect(screen.queryByText('Không tải được dữ liệu cây tháng này.')).toBeNull();
});

test('unknown rules version is not rendered as a different tree', async () => {
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, rulesVersion: 999, totalSessions: 1 } });
  render(<GardenScreen />);
  await screen.findByText('Cần cập nhật ứng dụng để xem cây tháng này');
  expect(screen.queryByTestId('monthly-tree-geometry')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Xem phiên tháng này' }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11' } });
});

test('credit overflow does not fabricate tree levels and leaves the source list available', async () => {
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 1, totalCredit: null, creditOverflow: true, partial: true, items: [{ id: 'work', title: 'Việc A', sessions: [{ id: 's', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] }] }] } });
  render(<GardenScreen />);
  await screen.findByText(/Không thể tính tổng tăng trưởng/);
  expect(screen.queryByTestId('monthly-tree-geometry')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Xem phiên tháng này' }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11' } });
});

test('qualifies a real zero when other credit amounts are missing', async () => {
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 2, partial: true, items: [{ id: 'work', title: 'Việc A', sessions: [
    { id: 'old', localDate: '2026-11-02', status: 'unknown', placement: 'unknown', qualityScore: 0, grossSeconds: 300, effectiveSeconds: 0, creditedSeconds: 0, growthDelta: 0, taskType: null, flags: [] },
    { id: 'real', localDate: '2026-11-03', status: 'valid', placement: 'pending', qualityScore: 0, grossSeconds: 300, effectiveSeconds: 0, creditedSeconds: 0, growthDelta: 0, taskType: 'Coding', flags: [] },
  ] }] } });
  render(<GardenScreen />);
  await screen.findByText(/Cây được dựng từ dữ liệu hiện có/);
  expect(screen.getByText('2 phiên · 0g 0p được cộng trong dữ liệu hiện có')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Cách đọc cây' }));
  expect(screen.getByText('Nét đứt nối các phiên đang chờ công việc đóng.')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Trở lại cây tương tác' }));
  expect(screen.getByTestId('garden-tree-waiting-work')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Xem phiên tháng này' }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11' } });
});

test('does not display a previous account snapshot on account change', async () => {
  const previous = { ...result, snapshot: { ...result.snapshot, totalSessions: 1, items: [{ id: 'private', title: 'Việc riêng A', sessions: [{ id: 'a', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.7, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 210, taskType: 'Coding', flags: [] }] }] } };
  load.mockResolvedValueOnce(previous);
  peek.mockReturnValue(previous);
  load.mockImplementationOnce(() => new Promise(() => {}));
  const rendered = render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Xem phiên tháng này' }));
  mockAuth = { status: 'signedIn', profile: { id: 'user-b', timeZoneId: 'Asia/Ho_Chi_Minh' } };
  rendered.rerender(<GardenScreen />);
  expect(load).toHaveBeenLastCalledWith('user-b', '2026-11', expect.any(AbortSignal));
  expect(screen.queryByTestId('garden-summary')).toBeNull();
  expect(screen.queryByLabelText('Nhánh Việc riêng A')).toBeNull();
});

test('returning to the garden refreshes snapshot and displays cached age if offline', async () => {
  const cachedAt = new Date('2026-11-26T04:30:00Z').getTime();
  load.mockResolvedValueOnce(result).mockResolvedValueOnce({ ...result, cached: true, loadedAt: cachedAt });
  render(<GardenScreen />);
  await screen.findByText('Tháng này chưa có phiên tập trung');
  act(() => { mockBlur?.(); mockFocus?.(); });
  await screen.findByText(/Dữ liệu lần cuối đã tải/);
  expect(screen.getByText(`Dữ liệu lần cuối đã tải · ${new Date(cachedAt).toLocaleString('vi-VN')}`)).toBeTruthy();
  expect(load).toHaveBeenCalledTimes(2);
});

test('returning to the garden marks the old snapshot as loading while the refresh is pending', async () => {
  load.mockResolvedValueOnce(result).mockImplementationOnce(() => new Promise(() => {}));
  render(<GardenScreen />);
  await screen.findByText('Tháng này chưa có phiên tập trung');
  act(() => { mockBlur?.(); mockFocus?.(); });
  expect(screen.queryByText('Tháng này chưa có phiên tập trung')).toBeNull();
  expect(screen.getByText('Đang tải dữ liệu cây…')).toBeTruthy();
});

test('opens a lookup scoped to the selected branch', async () => {
  const build = (id: string) => ({ id, localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] });
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 2, items: [
    { id: 'one', title: 'Việc một', sessions: [build('one-session')] },
    { id: 'two', title: 'Việc hai', sessions: [build('two-session')] },
  ] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  expect(screen.getByTestId('garden-tree-branch-one')).toBeTruthy();
  fireEvent.press(screen.getByTestId('garden-tree-branch-one'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11', workItemId: 'one', placement: 'branch' } });
});

test('sends distinct scopes for branch and waiting sessions after an item reopens', async () => {
  const build = (id: string, placement: string) => ({ id, localDate: '2026-11-02', status: 'valid', placement, qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] });
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 2, items: [
    { id: 'one', title: 'Việc một', sessions: [build('a-old', 'branch'), build('b-new', 'pending')] },
  ] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  fireEvent.press(screen.getByTestId('garden-tree-branch-one'));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11', workItemId: 'one', placement: 'branch' } });
  fireEvent.press(screen.getByTestId('garden-tree-waiting-one'));
  expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11', workItemId: 'one', placement: 'pending' } });
});

test('passes all represented session IDs when choosing overlapping tree groups', async () => {
  const build = (id: string) => ({ id, localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] });
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 100, items: [
    { id: 'one', title: 'Việc một', sessions: Array.from({ length: 99 }, (_, index) => build(`a${String(index).padStart(3, '0')}`)) },
    { id: 'two', title: 'Việc hai', sessions: [build('z-last')] },
  ] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  const groups = screen.getAllByLabelText('Các cụm gần nhau, 100 phiên');
  expect(groups).toHaveLength(1);
  const counts = screen.getAllByTestId(/^monthly-tree-group-count-/);
  expect(counts).toHaveLength(1);
  expect(counts[0].props.children.props.children).toBe('100');
  fireEvent.press(groups[0]);
  const ids = JSON.parse(mockPush.mock.lastCall?.[0].params.sessionIds);
  expect(ids).toHaveLength(100);
  expect(ids).toContain('z-last');
  expect(new Set(ids).size).toBe(100);
  fireEvent.press(screen.getByLabelText('Cách đọc cây'));
  expect(screen.getByText(/nhiều công việc/)).toBeTruthy();
});

test('explains the scope of first-page data without paging inside the overview', async () => {
  const build = (id: string) => ({ id, localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] });
  const first = { ...result, snapshot: { ...result.snapshot, nextCursor: 'cursor-2', totalSessions: 2, materialized: false, items: [{ id: 'one', title: 'Việc một', sessions: [build('a')] }] } };
  load.mockResolvedValue(first);
  render(<GardenScreen />);
  expect(await screen.findByText('Đã tải 1 / 2 phiên của tháng.')).toBeTruthy();
  expect(screen.getByText('2 phiên · 0g 5p được cộng trong dữ liệu hiện có')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Xem phiên tháng này' }));
  expect(load).toHaveBeenCalledTimes(1);
});

test('opens a lookup from an aggregate tree cluster without putting its token in the URL', async () => {
  const first = { ...result, snapshot: { ...result.snapshot, totalSessions: 101, nextCursor: 'next', snapshotToken: 'token', clusters: [{ id: 'bucket', status: 'valid', placement: 'pending', count: 101 }] } };
  load.mockResolvedValue(first);
  render(<GardenScreen />);
  fireEvent.press(await screen.findByLabelText('Cụm 101 phiên hợp lệ, vùng chờ, có thể gồm nhiều công việc, trên cây'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/garden-sessions', params: { month: '2026-11', clusterId: 'bucket' } });
  expect(load).toHaveBeenCalledTimes(1);
});

test('aggregate tree connects drawable clusters and leaves other sessions for lookup', async () => {
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 120, snapshotToken: 'token', clusters: [
    { id: 'branch', status: 'valid', placement: 'branch', count: 40 },
    { id: 'pending', status: 'cancelled', placement: 'pending', count: 30 },
    { id: 'unknown', status: 'unknown', placement: 'unknown', count: 25 },
    { id: 'invalid', status: 'invalid', placement: 'branch', count: 25 },
  ] } });
  render(<GardenScreen />);
  await screen.findByTestId('monthly-tree-geometry');
  expect(screen.getByTestId('aggregate-connection-branch')).toBeTruthy();
  expect(screen.getByTestId('aggregate-pending-stem')).toBeTruthy();
  expect(screen.getByTestId('aggregate-connection-pending')).toBeTruthy();
  expect(screen.getByTestId('aggregate-count-branch').props.children.props.children).toBe('40');
  expect(screen.getByTestId('aggregate-count-pending').props.children.props.children).toBe('30');
  expect(screen.queryByTestId('aggregate-connection-unknown')).toBeNull();
  expect(screen.queryByTestId('aggregate-connection-invalid')).toBeNull();
  expect(screen.queryByLabelText(/Cụm 25 phiên chưa rõ trạng thái/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Xem phiên tháng này' })).toBeTruthy();
});

test('aggregate tree shows a closed branch for invalid or unknown sessions without drawing them as leaves', async () => {
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 120, snapshotToken: 'token', clusters: [
    { id: 'invalid-branch', status: 'invalid', placement: 'branch', count: 60 },
    { id: 'unknown-branch', status: 'unknown', placement: 'branch', count: 60 },
  ] } });
  render(<GardenScreen />);
  await screen.findByTestId('monthly-tree-geometry');
  expect(screen.getByTestId('aggregate-bare-branch-invalid-branch')).toBeTruthy();
  expect(screen.getByTestId('aggregate-bare-branch-unknown-branch')).toBeTruthy();
  expect(screen.queryByTestId('aggregate-connection-invalid-branch')).toBeNull();
  expect(screen.queryByTestId('aggregate-connection-unknown-branch')).toBeNull();
  expect(screen.getByLabelText('Cụm 60 phiên không đủ điều kiện, trên nhánh, có thể gồm nhiều công việc, nhánh không có lá hợp lệ')).toBeTruthy();
});

test('tree leaf announces quality and opens an in-place peek sheet with detail navigation', async () => {
  const session = { id: 'leaf', workItemTitleAtScoring: 'Việc A', localDate: '2026-11-02', status: 'valid', placement: 'pending', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] };
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 1, items: [{ id: 'work', title: 'Việc A', sessions: [session] }] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  fireEvent.press(screen.getByLabelText('Lá: Việc A, 2026-11-02, Đang chờ việc hoàn thành, Chất lượng 80%'));
  expect(screen.getByTestId('garden-leaf-peek')).toBeTruthy();
  expect(screen.getByText('Lá sẽ lên nhánh khi bạn đóng công việc này.')).toBeTruthy();
  fireEvent.press(screen.getByTestId('garden-leaf-peek-detail'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/session/[id]', params: { id: 'leaf' } });
});

test('draws real sessions as visible leaf silhouettes, keeping the empty tree leaf-free', async () => {
  const session = { id: 'visible', workItemTitleAtScoring: 'Việc A', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] };
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 1, items: [{ id: 'work', title: 'Việc A', sessions: [session] }] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  const leaf = screen.getByTestId('garden-tree-leaf-shape-visible');
  expect(leaf.props.d).toMatch(/Q/);
  expect(screen.getAllByTestId(/^garden-tree-leaf-shape-/)).toHaveLength(1);
});

test('web renders an SVG group with keyboard activation rather than an HTML button inside SVG', async () => {
  const previous = Platform.OS;
  Platform.OS = 'web';
  try {
    const session = { id: 'web-leaf', workItemTitleAtScoring: 'Việc A', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] };
    const snapshot = { ...result.snapshot, totalSessions: 1, items: [{ id: 'work', title: 'Việc A', sessions: [session] }] };
    const geometry = generateMonthlyTree(toTreeInput(snapshot as never));
    const onLeaf = jest.fn();
    // The vine is the web presentation for eligible months; this verifies the
    // SVG fallback keeps its keyboard-accessible group on web.
    render(<GardenTreeScene
      geometry={geometry}
      color="#3c8bab"
      leafLabel={() => 'Lá: Việc A, 2026-11-02, Đã gắn vào nhánh, Chất lượng 80%'}
      onLeaf={onLeaf}
      onGroup={jest.fn()}
      onBranch={jest.fn()}
      onWaiting={jest.fn()}
    />);
    const leaf = await screen.findByLabelText('Lá: Việc A, 2026-11-02, Đã gắn vào nhánh, Chất lượng 80%');
    expect(leaf.type).toBe('g');
    expect(leaf.props.tabIndex).toBe(0);
    fireEvent(leaf, 'keyDown', { key: 'Enter', preventDefault: jest.fn() });
    expect(onLeaf).toHaveBeenCalledWith('web-leaf');
  } finally { Platform.OS = previous; }
});

test('frames a populated tree closely while preserving the complete trunk and leaves', async () => {
  const session = { id: 'frame', workItemTitleAtScoring: 'Việc A', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] };
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 1, items: [{ id: 'work', title: 'Việc A', sessions: [session] }] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  const svg = screen.getByTestId('garden-tree-svg');
  const { minX: x, minY: y, vbWidth: width, vbHeight: height } = svg.props;
  expect(width).toBeGreaterThan(0);
  expect(height).toBeGreaterThan(0);
  expect(x).toBeLessThan(500);
  expect(y + height).toBeGreaterThan(900);
});


test('renders the twig from the scene geometry for each branch leaf', async () => {
  const session = { id: 'curve-leaf', workItemTitleAtScoring: 'Việc A', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] };
  const snapshot = { ...result.snapshot, totalSessions: 1, totalCredit: 9000, items: [{ id: 'work', title: 'Việc A', sessions: [session] }] };
  load.mockResolvedValue({ ...result, snapshot });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  const twig = screen.getByTestId('garden-tree-leaf-stem-curve-leaf');
  const geometry = generateMonthlyTree(toTreeInput(snapshot as never));
  const scene = makeSkiaScene(geometry, new Map([['curve-leaf', 'Coding']]), new Map([['curve-leaf', 0.8]]));
  expect(twig.props.d).toBe(petiolePath({ ...scene.leaves[0], radius: leafRadius(scene.leaves[0]) }));
});

test('gives a leaf a 48dp touch diameter at narrow widths and disambiguates adjacent leaves', async () => {
  const sessions = Array.from({ length: 12 }, (_, index) => ({ id: `near-${index}`, workItemTitleAtScoring: 'Việc A', localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 300, effectiveSeconds: 300, creditedSeconds: 300, growthDelta: 240, taskType: 'Coding', flags: [] }));
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: sessions.length, totalCredit: 500000, items: [{ id: 'work', title: 'Việc A', sessions }] } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  const svg = screen.getByTestId('garden-tree-svg');
  fireEvent(screen.getByTestId('garden-tree-scene'), 'layout', { nativeEvent: { layout: { width: 150, height: 330 } } });
  const target = screen.getByTestId('garden-tree-leaf-target-near-0');
  const { vbWidth, vbHeight } = svg.props;
  const scale = Math.min(150 / vbWidth, 330 / vbHeight);
  expect(Number(target.props.r) * 2 * scale).toBeGreaterThanOrEqual(48 - 1e-8);
  fireEvent.press(screen.getAllByLabelText('Lá: Việc A, 2026-11-02, Đã gắn vào nhánh, Chất lượng 80%')[0]);
  expect(JSON.parse(mockPush.mock.lastCall?.[0].params.sessionIds).length).toBeGreaterThan(1);
});

test('keeps each complete 48dp leaf target inside the viewBox on a narrow screen', async () => {
  const items = Array.from({ length: 30 }, (_, index) => ({ id: `item-${index}`, title: `Việc ${index}`, sessions: [{ id: `edge-${index}`, workItemTitleAtScoring: `Việc ${index}`, localDate: '2026-11-02', status: 'valid', placement: 'branch', qualityScore: 0.8, grossSeconds: 3600, effectiveSeconds: 3600, creditedSeconds: 3600, growthDelta: 3000, taskType: 'Coding', flags: [] }] }));
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: items.length, totalCredit: 100000, items } });
  render(<GardenScreen />);
  fireEvent.press(await screen.findByRole('button', { name: 'Trở lại cây tương tác' }));
  const svg = screen.getByTestId('garden-tree-svg');
  fireEvent(screen.getByTestId('garden-tree-scene'), 'layout', { nativeEvent: { layout: { width: 90, height: 330 } } });
  const { minX, minY, vbWidth, vbHeight } = svg.props;
  const targets = screen.getAllByTestId(/^garden-tree-(leaf|group)-target-/);
  expect(targets.length).toBeGreaterThan(0);
  for (const target of targets) {
    const { cx, cy, r } = target.props;
    expect(Number(cx) - Number(r)).toBeGreaterThanOrEqual(Number(minX));
    expect(Number(cx) + Number(r)).toBeLessThanOrEqual(Number(minX) + Number(vbWidth));
    expect(Number(cy) - Number(r)).toBeGreaterThanOrEqual(Number(minY));
    expect(Number(cy) + Number(r)).toBeLessThanOrEqual(Number(minY) + Number(vbHeight));
  }
});

test('shows the windowsill pot instead of a bare stick when a month has sessions but zero leaves', async () => {
  const shortSession = { id: 'short-1', workItemTitleAtScoring: 'Việc ngắn', localDate: '2026-11-02', status: 'invalid', placement: 'pending', qualityScore: 0, grossSeconds: 28, effectiveSeconds: 0, creditedSeconds: 0, growthDelta: 0, taskType: 'Coding', flags: [] };
  load.mockResolvedValue({ ...result, snapshot: { ...result.snapshot, totalSessions: 1, totalCredit: 0, items: [{ id: 'work', title: 'Việc ngắn', sessions: [shortSession] }] } });
  render(<GardenScreen />);
  expect(await screen.findByTestId('garden-no-leaf-pot')).toBeTruthy();
  expect(screen.queryByTestId('monthly-tree-geometry')).toBeNull();
  expect(screen.getByText('Hoàn thành phiên đủ ngưỡng để mọc chiếc lá đầu tiên.')).toBeTruthy();
});
