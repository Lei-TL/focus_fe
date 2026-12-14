import { fireEvent, render, screen, within } from '@testing-library/react-native';
import * as Native from 'react-native';

import TasksScreen from '@/app/(tabs)/tasks/index';
import type { WorkItemDetail } from '@/core/api/types';
import { useWorkItems } from '@/hooks/use-work-items';
import { AppThemeProvider } from '@/theme/theme-context';
import { lightColors } from '@/theme/tokens';

const mockPush = jest.fn();
let mockSession: unknown = null;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), navigate: jest.fn() }),
  useFocusEffect: jest.fn(),
}));

jest.mock('@/context/session-context', () => ({
  useOptionalSession: () => mockSession,
}));

jest.mock('@/hooks/use-work-items', () => ({
  useWorkItems: jest.fn(),
}));

jest.mock('@/context/auth-context', () => ({
  useAuth: () => ({ profile: { displayName: 'Bảo Ngọc' } }),
}));

const useWorkItemsMock = useWorkItems as jest.MockedFunction<typeof useWorkItems>;

function item(overrides: Partial<WorkItemDetail> = {}): WorkItemDetail {
  return {
    id: 'w1',
    title: 'Học React Native',
    description: null,
    type: 'Coding',
    complexity: 'M',
    deadline: null,
    status: 'Open',
    userEstimateMinutes: null,
    closedAt: null,
    contextVersion: 0,
    devContext: null,
    createdAt: '2026-10-19T03:00:00.000Z',
    updatedAt: '2026-10-19T03:00:00.000Z',
    ...overrides,
  };
}

function mockHook(overrides: Partial<ReturnType<typeof useWorkItems>> = {}) {
  const value: ReturnType<typeof useWorkItems> = {
    items: [],
    totalCount: 0,
    filters: { status: null, type: null },
    setFilters: jest.fn(),
    loading: false,
    refreshing: false,
    loadingMore: false,
    error: null,
    hasMore: false,
    reload: jest.fn(),
    refresh: jest.fn(),
    loadMore: jest.fn(),
    ...overrides,
  };
  useWorkItemsMock.mockReturnValue(value);
  return value;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSession = null;
});

describe('TasksScreen', () => {
  test('uses the light system palette for both the Workspace and its work item text', () => {
    const scheme = jest.spyOn(Native, 'useColorScheme').mockReturnValue('light');
    try {
      mockHook({ items: [item({ deadline: '2026-12-15T12:00:00.000Z' })], totalCount: 1 });
      render(<AppThemeProvider mode="system"><TasksScreen /></AppThemeProvider>);
      expect(screen.getByText('Công việc')).toHaveStyle({ color: lightColors.text });
      expect(screen.getByText('Học React Native')).toHaveStyle({ color: lightColors.text });
      expect(screen.getByText('Lập trình · M')).toHaveStyle({ color: lightColors.primary });
      expect(screen.getByText(/Hạn chót:/)).toHaveStyle({ color: lightColors.muted });
      fireEvent.press(screen.getByTestId('tasks-create'));
      expect(mockPush).toHaveBeenCalledWith('/tasks/new');
    } finally {
      scheme.mockRestore();
    }
  });

  test('renders real work item fields without priority or session placeholders', () => {
    mockHook({
      items: [item({ deadline: '2026-12-15T12:00:00.000Z' })],
      totalCount: 1,
    });

    render(<TasksScreen />);

    expect(screen.getByText('Học React Native')).toBeTruthy();
    expect(screen.queryByTestId('tasks-welcome-scene')).toBeNull();
    expect(screen.getByText('Lập trình · M')).toBeTruthy();
    expect(screen.getAllByText('Đang mở').length).toBeGreaterThan(0);
    expect(screen.getByText(/Hạn chót:/)).toBeTruthy();
    expect(screen.queryByText(/phiên/)).toBeNull();
  });

  test('opens the detail route when a card is pressed', () => {
    mockHook({ items: [item()], totalCount: 1 });

    render(<TasksScreen />);
    fireEvent.press(screen.getByTestId('work-item-w1'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/tasks/[id]',
      params: { id: 'w1' },
    });
  });

  test('shows the loading state on the first load', () => {
    mockHook({ loading: true });

    render(<TasksScreen />);

    expect(screen.getByTestId('tasks-loading')).toBeTruthy();
  });

  test('shows an empty state when there are no items', () => {
    mockHook();

    render(<TasksScreen />);

    expect(screen.getByTestId('tasks-empty')).toBeTruthy();
    expect(screen.getByTestId('tasks-welcome-scene')).toBeTruthy();
    expect(screen.getByText(/chiếc lá đầu tiên/)).toBeTruthy();
    expect(screen.queryByTestId('tasks-create')).toBeNull();
    fireEvent.press(screen.getByTestId('tasks-empty-create'));
    expect(mockPush).toHaveBeenCalledWith('/tasks/new');
    fireEvent.press(screen.getByRole('button', { name: 'Hồ sơ' }));
    expect(mockPush).toHaveBeenCalledWith('/profile');
  });

  test('a filter with no matches offers to clear the filter', () => {
    const value = mockHook({ filters: { status: 'Done', type: null } });
    render(<TasksScreen />);
    fireEvent.press(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
    expect(screen.queryByTestId('tasks-welcome-scene')).toBeNull();
    expect(value.setFilters).toHaveBeenCalledWith({ status: null, type: null });
    expect(screen.queryByTestId('tasks-empty-create')).toBeNull();
  });

  test('shows an error with retry', () => {
    const value = mockHook({ error: 'Không tải được danh sách công việc.' });

    render(<TasksScreen />);

    expect(screen.getByTestId('tasks-error')).toBeTruthy();
    fireEvent.press(screen.getByTestId('tasks-retry'));
    expect(value.reload).toHaveBeenCalledTimes(1);
  });

  test('updates the status filter inside the bottom sheet', () => {
    const value = mockHook();

    render(<TasksScreen />);
    expect(screen.queryByTestId('tasks-filter-sheet')).toBeNull();

    fireEvent.press(screen.getByTestId('tasks-filter-open'));
    expect(screen.getByTestId('tasks-filter-sheet')).toBeTruthy();

    fireEvent.press(screen.getByTestId('filter-status-Done'));

    expect(value.setFilters).toHaveBeenCalledWith({ status: 'Done', type: null });
    // The sheet only closes on Xong, the backdrop, or Android back.
    expect(screen.getByTestId('tasks-filter-sheet')).toBeTruthy();
  });

  test('summarises active filters in the trigger and pill row', () => {
    const value = mockHook({ filters: { status: 'Done', type: 'Coding' } });

    render(<TasksScreen />);

    const trigger = screen.getByTestId('tasks-filter-open');
    expect(within(trigger).getByText('Bộ lọc · 2')).toBeTruthy();
    expect(trigger.props.accessibilityState?.expanded).toBe(false);

    expect(within(screen.getByTestId('tasks-active-filter-status')).getByText('Đã xong')).toBeTruthy();
    expect(within(screen.getByTestId('tasks-active-filter-type')).getByText('Lập trình')).toBeTruthy();

    fireEvent.press(screen.getByTestId('tasks-active-filter-status'));
    expect(value.setFilters).toHaveBeenCalledWith({ status: null, type: 'Coding' });

    fireEvent.press(screen.getByTestId('tasks-active-filter-type'));
    expect(value.setFilters).toHaveBeenCalledWith({ status: 'Done', type: null });
  });

  test('clears every filter from the sheet and disables the action when none are active', () => {
    const withFilters = mockHook({ filters: { status: 'Done', type: 'Coding' } });
    const view = render(<TasksScreen />);

    fireEvent.press(screen.getByTestId('tasks-filter-open'));
    fireEvent.press(screen.getByTestId('tasks-filter-clear'));
    expect(withFilters.setFilters).toHaveBeenCalledWith({ status: null, type: null });
    view.unmount();

    const withoutFilters = mockHook();
    render(<TasksScreen />);
    fireEvent.press(screen.getByTestId('tasks-filter-open'));

    const clear = screen.getByTestId('tasks-filter-clear');
    expect(clear.props.accessibilityState?.disabled).toBe(true);
    fireEvent.press(clear);
    expect(withoutFilters.setFilters).not.toHaveBeenCalled();
  });

  test('closes the filter sheet with Xong and with the backdrop', () => {
    mockHook();
    render(<TasksScreen />);

    fireEvent.press(screen.getByTestId('tasks-filter-open'));
    expect(screen.getByTestId('tasks-filter-open').props.accessibilityState?.expanded).toBe(true);
    fireEvent.press(screen.getByTestId('tasks-filter-done'));
    expect(screen.queryByTestId('tasks-filter-sheet')).toBeNull();
    expect(screen.getByTestId('tasks-filter-open').props.accessibilityState?.expanded).toBe(false);

    fireEvent.press(screen.getByTestId('tasks-filter-open'));
    fireEvent.press(
      screen.getByTestId('tasks-filter-sheet-backdrop', { includeHiddenElements: true })
    );
    expect(screen.queryByTestId('tasks-filter-sheet')).toBeNull();
  });

  test('requests the next page from the load-more button', () => {
    const value = mockHook({ items: [item()], totalCount: 2, hasMore: true });

    render(<TasksScreen />);
    fireEvent.press(screen.getByTestId('tasks-load-more'));

    expect(value.loadMore).toHaveBeenCalledTimes(1);
  });

  test('renders quick-start play button on non-first open items without using "phiên"', () => {
    const first = item({ id: 'w1', title: 'Việc đầu tiên' });
    const second = item({ id: 'w2', title: 'Việc thứ hai' });
    const doneItem = item({ id: 'w3', title: 'Việc đã xong', status: 'Done' });
    mockHook({ items: [first, second, doneItem], totalCount: 3 });

    render(<TasksScreen />);
    expect(screen.getByTestId('work-item-start-w2')).toBeTruthy();
    expect(screen.queryByTestId('work-item-start-w3')).toBeNull();
    expect(screen.queryByText(/phiên/)).toBeNull();
  });

  test('hides quick-start buttons when a session is active and surfaces quick-start errors when filtered', async () => {
    mockSession = {
      state: {
        kind: 'active',
        session: {
          sessionId: 's1',
          workItemId: 'w1',
          workItemTitle: 'Đang chạy',
          serverStartTime: '2026-10-20T01:00:00Z',
          plannedSeconds: 1500,
          clockOffsetMs: 0,
        },
      },
      isStarting: false,
      start: jest.fn(),
    };
    mockHook({ items: [item({ id: 'w1' }), item({ id: 'w2' })], totalCount: 2 });
    const view = render(<TasksScreen />);
    expect(screen.queryByTestId('workspace-quick-start')).toBeNull();
    expect(screen.queryByTestId('work-item-start-w2')).toBeNull();

    mockSession = {
      state: { kind: 'idle' },
      isStarting: false,
      start: jest.fn().mockRejectedValue(new Error('Bận')),
    };
    mockHook({
      items: [item({ id: 'w2' })],
      totalCount: 1,
      filters: { status: 'Open', type: null },
    });
    view.rerender(<TasksScreen />);
    fireEvent.press(screen.getByTestId('work-item-start-w2'));
    expect(await screen.findByTestId('tasks-quick-start-error')).toHaveTextContent('Không thể bắt đầu ngay. Vui lòng thử lại.');
  });
});
