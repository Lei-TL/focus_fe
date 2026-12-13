import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { InternalAxiosRequestConfig } from 'axios';
import { AxiosError } from 'axios';
import * as Native from 'react-native';

import WorkItemDetailScreen from '@/app/(tabs)/tasks/[id]/index';
import type {
  DependencyDetail,
  WorkItemDetail,
  WorkItemDetailWithLinks,
} from '@/core/api/types';
import { useDependencyItems } from '@/hooks/use-dependency-items';
import { useWorkItemDetail } from '@/hooks/use-work-item-detail';
import {
  addWorkItemDependency,
  changeWorkItemStatus,
  deleteWorkItem,
  loadAllWorkItems,
  removeWorkItemDependency,
} from '@/services/work-items-service';
import { AppThemeProvider } from '@/theme/theme-context';
import { lightColors } from '@/theme/tokens';

const mockBack = jest.fn();
const mockPush = jest.fn();
const mockStartSession = jest.fn();
const mockResumeSession = jest.fn();
let mockLatestSessionByWorkItem: Record<string, string> = {};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'w1' }),
  useRouter: () => ({ back: mockBack, push: mockPush }),
  useFocusEffect: jest.fn(),
}));

jest.mock('@/context/auth-context', () => ({
  useAuth: () => ({ profile: { id: 'a', defaultSessionMinutes: 50 } }),
}));

jest.mock('@/context/session-context', () => ({
  useSession: () => ({
    state: { kind: 'idle' },
    checkedOnce: true,
    recovery: { status: 'idle', message: null },
    start: mockStartSession,
    resume: mockResumeSession,
    isStarting: false,
    latestSessionByWorkItem: mockLatestSessionByWorkItem,
  }),
}));

jest.mock('@/hooks/use-work-item-detail', () => ({
  useWorkItemDetail: jest.fn(),
}));

jest.mock('@/hooks/use-dependency-items', () => ({
  useDependencyItems: jest.fn(),
}));

jest.mock('@/services/work-items-service', () => ({
  addWorkItemDependency: jest.fn(),
  changeWorkItemStatus: jest.fn(),
  deleteWorkItem: jest.fn(),
  loadAllWorkItems: jest.fn(),
  removeWorkItemDependency: jest.fn(),
}));

const useDetailMock = useWorkItemDetail as jest.MockedFunction<typeof useWorkItemDetail>;
const useDependencyMock = useDependencyItems as jest.MockedFunction<typeof useDependencyItems>;
const addDependencyMock = addWorkItemDependency as jest.MockedFunction<
  typeof addWorkItemDependency
>;
const changeStatusMock = changeWorkItemStatus as jest.MockedFunction<
  typeof changeWorkItemStatus
>;
const deleteMock = deleteWorkItem as jest.MockedFunction<typeof deleteWorkItem>;
const loadAllMock = loadAllWorkItems as jest.MockedFunction<typeof loadAllWorkItems>;
const removeDependencyMock = removeWorkItemDependency as jest.MockedFunction<
  typeof removeWorkItemDependency
>;

function httpError(status: number): AxiosError {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', String(status), config, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config,
    data: undefined,
  });
}

function item(overrides: Partial<WorkItemDetail> = {}): WorkItemDetail {
  return {
    id: 'w1',
    title: 'Việc chính',
    description: 'Mô tả công việc',
    type: 'Coding',
    complexity: 'M',
    deadline: null,
    status: 'Open',
    userEstimateMinutes: 45,
    closedAt: null,
    contextVersion: 0,
    devContext: null,
    createdAt: '2026-10-19T03:00:00.000Z',
    updatedAt: '2026-10-19T03:00:00.000Z',
    ...overrides,
  };
}

function detailWithLinks(
  overrides: Partial<WorkItemDetailWithLinks> = {}
): WorkItemDetailWithLinks {
  return { ...item(), dependsOnWorkItemIds: [], ...overrides };
}

function mockDetail(current: WorkItemDetailWithLinks = detailWithLinks()) {
  const value = {
    detail: current,
    loading: false,
    error: null,
    refresh: jest.fn(),
    applyWorkItem: jest.fn(),
  };
  useDetailMock.mockReturnValue(value);
  return value;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockLatestSessionByWorkItem = {};
  useDependencyMock.mockReturnValue({ items: {}, loading: false });
  loadAllMock.mockResolvedValue([]);
});

afterEach(() => jest.restoreAllMocks());

describe('WorkItemDetailScreen', () => {
  test('uses light-mode text on the description and dependency cards', () => {
    jest.spyOn(Native, 'useColorScheme').mockReturnValue('light');
    mockDetail();
    render(<AppThemeProvider mode="system"><WorkItemDetailScreen /></AppThemeProvider>);
    expect(screen.getByText('Mô tả công việc')).toHaveStyle({ color: lightColors.text });
    expect(screen.getByText('Chưa có phụ thuộc.')).toHaveStyle({ color: lightColors.muted });
  });

  test('renders dependency titles resolved from the detail endpoint', () => {
    mockDetail(detailWithLinks({ dependsOnWorkItemIds: ['w2'] }));
    useDependencyMock.mockReturnValue({
      items: { w2: item({ id: 'w2', title: 'Việc phụ thuộc' }) },
      loading: false,
    });

    render(<WorkItemDetailScreen />);

    expect(screen.getByText('Việc phụ thuộc')).toBeTruthy();
    expect(screen.getByText('Mô tả công việc')).toBeTruthy();
  });

  test('links to the latest session the app knows for this work item', () => {
    mockDetail();
    mockLatestSessionByWorkItem = { w1: 's1' };

    render(<WorkItemDetailScreen />);

    fireEvent.press(screen.getByTestId('work-item-latest-session'));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/session/[id]',
      params: { id: 's1' },
    });
  });

  test('shows the 409 message when deleting a work item that has sessions', async () => {
    mockDetail();
    deleteMock.mockRejectedValue(httpError(409));

    render(<WorkItemDetailScreen />);
    fireEvent.press(screen.getByTestId('work-item-delete'));
    fireEvent.press(screen.getByTestId('work-item-delete-confirm'));

    await waitFor(() =>
      expect(screen.getByTestId('work-item-delete-error')).toHaveTextContent(
        'Công việc đã có phiên làm việc nên không thể xóa.'
      )
    );
    expect(deleteMock).toHaveBeenCalledWith('w1');
    expect(mockBack).not.toHaveBeenCalled();
    // The dialog stays open so the user can read the reason and back out.
    expect(screen.getByTestId('work-item-delete-dialog')).toBeTruthy();
  });

  test('does not delete when the confirmation is cancelled', () => {
    mockDetail();

    render(<WorkItemDetailScreen />);
    fireEvent.press(screen.getByTestId('work-item-delete'));
    fireEvent.press(screen.getByTestId('work-item-delete-cancel'));

    expect(deleteMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('work-item-delete-dialog')).toBeNull();
    expect(mockBack).not.toHaveBeenCalled();
  });

  test('deletes the work item and returns to the list after confirmation', async () => {
    mockDetail();
    deleteMock.mockResolvedValue();

    render(<WorkItemDetailScreen />);
    fireEvent.press(screen.getByTestId('work-item-delete'));
    fireEvent.press(screen.getByTestId('work-item-delete-confirm'));

    await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));
    expect(deleteMock).toHaveBeenCalledWith('w1');
  });

  test('shows the duplicate dependency message on 409', async () => {
    mockDetail(detailWithLinks({ dependsOnWorkItemIds: [] }));
    loadAllMock.mockResolvedValue([item(), item({ id: 'w2', title: 'Việc ứng viên' })]);
    addDependencyMock.mockRejectedValue(httpError(409));

    render(<WorkItemDetailScreen />);
    fireEvent.press(screen.getByTestId('work-item-add-dependency'));

    const candidate = await screen.findByTestId('dependency-candidate-w2');
    fireEvent.press(candidate);

    await waitFor(() => expect(screen.getByText('Phụ thuộc này đã tồn tại.')).toBeTruthy());
    expect(addDependencyMock).toHaveBeenCalledWith('w1', 'w2');
  });

  test('applies the updated item after changing status', async () => {
    const value = mockDetail();
    changeStatusMock.mockResolvedValue(item({ status: 'Done' }));

    render(<WorkItemDetailScreen />);
    fireEvent.press(screen.getByTestId('work-item-status-Done'));

    await waitFor(() =>
      expect(value.applyWorkItem).toHaveBeenCalledWith(expect.objectContaining({ status: 'Done' }))
    );
  });

  test('reports a failed refresh after adding a dependency', async () => {
    const value = mockDetail(detailWithLinks({ dependsOnWorkItemIds: [] }));
    value.refresh.mockResolvedValue(false);
    loadAllMock.mockResolvedValue([item(), item({ id: 'w2', title: 'Việc ứng viên' })]);
    addDependencyMock.mockResolvedValue({
      workItemId: 'w1',
      dependsOnWorkItemId: 'w2',
    } as DependencyDetail);

    render(<WorkItemDetailScreen />);
    fireEvent.press(screen.getByTestId('work-item-add-dependency'));
    fireEvent.press(await screen.findByTestId('dependency-candidate-w2'));

    await waitFor(() =>
      expect(screen.getByTestId('work-item-detail-refresh-error')).toBeTruthy()
    );
    expect(screen.getByText(/Đã thêm phụ thuộc nhưng chưa tải lại được/)).toBeTruthy();
    expect(value.refresh).toHaveBeenCalledTimes(1);
  });

  test('reports a failed refresh after removing a dependency', async () => {
    const value = mockDetail(detailWithLinks({ dependsOnWorkItemIds: ['w2'] }));
    value.refresh.mockResolvedValue(false);
    useDependencyMock.mockReturnValue({
      items: { w2: item({ id: 'w2', title: 'Việc phụ thuộc' }) },
      loading: false,
    });
    removeDependencyMock.mockResolvedValue();

    render(<WorkItemDetailScreen />);
    fireEvent.press(screen.getByTestId('work-item-remove-dependency-w2'));

    await waitFor(() =>
      expect(screen.getByText(/Đã xóa phụ thuộc nhưng chưa tải lại được/)).toBeTruthy()
    );
  });

  test('removes a dependency and refreshes the detail', async () => {
    const value = mockDetail(detailWithLinks({ dependsOnWorkItemIds: ['w2'] }));
    useDependencyMock.mockReturnValue({
      items: { w2: item({ id: 'w2', title: 'Việc phụ thuộc' }) },
      loading: false,
    });
    removeDependencyMock.mockResolvedValue();

    render(<WorkItemDetailScreen />);
    fireEvent.press(screen.getByTestId('work-item-remove-dependency-w2'));

    await waitFor(() => expect(value.refresh).toHaveBeenCalledTimes(1));
    expect(removeDependencyMock).toHaveBeenCalledWith('w1', 'w2');
  });

  test('only offers starting a session for Open work items', () => {
    mockDetail();
    render(<WorkItemDetailScreen />);

    expect(screen.getByTestId('session-start')).toBeTruthy();
  });

  test('hides the start control for a closed work item', () => {
    mockDetail(detailWithLinks({ status: 'Done' }));
    render(<WorkItemDetailScreen />);

    expect(screen.queryByTestId('session-start')).toBeNull();
  });

  test('starts a session with the chosen duration then opens the focus tab', async () => {
    mockDetail();
    mockStartSession.mockResolvedValue({});

    render(<WorkItemDetailScreen />);
    fireEvent.press(screen.getByTestId('session-duration'));
    fireEvent.press(screen.getByTestId('session-duration-25'));
    fireEvent.press(screen.getByRole('button', { name: 'Áp dụng' }));
    expect(mockStartSession).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('session-start'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/focus'));
    expect(mockStartSession).toHaveBeenCalledWith({
      workItemId: 'w1',
      workItemTitle: 'Việc chính',
      plannedSeconds: 1500,
    });
  });
});
