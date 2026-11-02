import { Platform } from 'react-native';

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { router } from 'expo-router';

import {
  SESSION_ALERTS_DECISION_KEY,
  SESSION_END_CHANNEL_ID,
  alertsSupported,
  cancelSessionEndAlert,
  readSessionAlertDecision,
  recordSessionAlertDeclined,
  requestSessionAlertPermission,
  scheduleSessionEndAlert,
  setupSessionAlerts,
  subscribeSessionAlertNavigation,
} from '@/services/session-alerts';
// The web platform implementation Metro resolves for `@/services/session-alerts`
// on web; imported directly here so the no-op path is testable on any platform.
import * as sessionAlertsWeb from '@/services/session-alerts.web';

// The global jest.setup mock keeps the native module loadable; this file drives
// the same mock with per-test implementations so the storage-backed decision is
// observable and the notification calls are assertable.
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

const scheduleMock = Notifications.scheduleNotificationAsync as jest.Mock;
const cancelAllMock = Notifications.cancelAllScheduledNotificationsAsync as jest.Mock;
const requestPermissionMock = Notifications.requestPermissionsAsync as jest.Mock;
const responseListenerMock = Notifications.addNotificationResponseReceivedListener as jest.Mock;
const pushMock = router.push as jest.Mock;
const storage = AsyncStorage as unknown as { getItem: jest.Mock; setItem: jest.Mock };

const futureMs = () => Date.now() + 45 * 60 * 1000;

beforeEach(async () => {
  jest.clearAllMocks();
  storage.getItem.mockResolvedValue(null);
  storage.setItem.mockResolvedValue(undefined);
  scheduleMock.mockResolvedValue('scheduled-id');
  cancelAllMock.mockResolvedValue(undefined);
  requestPermissionMock.mockResolvedValue({ granted: false });
  // Reset the service's stored identifier so each test starts from "nothing is
  // scheduled"; cancel is a no-op that only clears the internal handle.
  await cancelSessionEndAlert();
  jest.clearAllMocks();
});

describe('session-alerts scheduling', () => {
  test('cancels stale notifications and schedules a date trigger with the session payload', async () => {
    const plannedEndMs = futureMs();

    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs,
      workItemTitle: 'Việc chính',
    });

    expect(cancelAllMock).toHaveBeenCalledTimes(1);
    expect(scheduleMock).toHaveBeenCalledTimes(1);
    const request = scheduleMock.mock.calls[0][0];
    expect(request.content).toMatchObject({
      title: 'Đã hết thời gian dự kiến',
      body: 'Việc chính · phiên đang mở',
      data: { sessionId: 's1' },
    });
    expect(request.trigger).toEqual({
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(plannedEndMs),
    });
    expect(request.trigger.date).toBeInstanceOf(Date);
  });

  test('skips a planned end that is already in the past', async () => {
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: Date.now() - 1000,
      workItemTitle: 'Việc chính',
    });

    expect(scheduleMock).not.toHaveBeenCalled();
    expect(cancelAllMock).not.toHaveBeenCalled();
  });

  test('cancel clears the scheduled notification without throwing', async () => {
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc chính',
    });

    await expect(cancelSessionEndAlert()).resolves.toBeUndefined();
    // Once for the re-schedule's own clear, once for the explicit cancel.
    expect(cancelAllMock).toHaveBeenCalledTimes(2);
  });

  test('scheduling twice keeps a single pending alert (clear-before-schedule)', async () => {
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc A',
    });
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc A',
    });

    // Every schedule clears all previously scheduled alerts first, so a restore
    // never stacks duplicates: clear + schedule happen exactly once per call.
    expect(cancelAllMock).toHaveBeenCalledTimes(2);
    expect(scheduleMock).toHaveBeenCalledTimes(2);
  });

  test('swallows a native schedule failure instead of rejecting', async () => {
    scheduleMock.mockRejectedValue(new Error('native down'));

    await expect(
      scheduleSessionEndAlert({
        sessionId: 's1',
        plannedEndMs: futureMs(),
        workItemTitle: 'Việc A',
      })
    ).resolves.toBeUndefined();
  });
});

describe('session-alerts permission', () => {
  test('persists granted when the OS prompt is accepted', async () => {
    requestPermissionMock.mockResolvedValue({ granted: true });

    await expect(requestSessionAlertPermission()).resolves.toBe(true);
    expect(storage.setItem).toHaveBeenCalledWith(SESSION_ALERTS_DECISION_KEY, 'granted');
  });

  test('persists declined when the OS prompt is refused', async () => {
    requestPermissionMock.mockResolvedValue({ granted: false });

    await expect(requestSessionAlertPermission()).resolves.toBe(false);
    expect(storage.setItem).toHaveBeenCalledWith(SESSION_ALERTS_DECISION_KEY, 'declined');
  });

  test('treats a throwing permission call as a decline and never rejects', async () => {
    requestPermissionMock.mockRejectedValue(new Error('no permission API'));

    await expect(requestSessionAlertPermission()).resolves.toBe(false);
    expect(storage.setItem).toHaveBeenCalledWith(SESSION_ALERTS_DECISION_KEY, 'declined');
  });

  test('records an explicit "not now" without touching the native API', async () => {
    await recordSessionAlertDeclined();

    expect(storage.setItem).toHaveBeenCalledWith(SESSION_ALERTS_DECISION_KEY, 'declined');
    expect(requestPermissionMock).not.toHaveBeenCalled();
  });

  test('reads the persisted decision, defaulting to undecided', async () => {
    storage.getItem.mockResolvedValue('granted');
    await expect(readSessionAlertDecision()).resolves.toBe('granted');

    storage.getItem.mockResolvedValue('declined');
    await expect(readSessionAlertDecision()).resolves.toBe('declined');

    storage.getItem.mockResolvedValue(null);
    await expect(readSessionAlertDecision()).resolves.toBe('undecided');
  });

  test('a storage read failure defaults to undecided', async () => {
    storage.getItem.mockRejectedValue(new Error('storage unavailable'));

    await expect(readSessionAlertDecision()).resolves.toBe('undecided');
  });
});

describe('session-alerts setup', () => {
  test('installs the foreground handler and, on Android, the notification channel', async () => {
    // No earlier test calls setup, so the once-per-process guards are still unset;
    // toggling the platform to Android exercises the channel branch in the same
    // module instance.
    const previous = Platform.OS;
    (Platform as unknown as { OS: string }).OS = 'android';
    try {
      await setupSessionAlerts();
      expect(Notifications.setNotificationHandler).toHaveBeenCalled();
      expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
        SESSION_END_CHANNEL_ID,
        expect.objectContaining({ name: expect.any(String) })
      );
    } finally {
      (Platform as unknown as { OS: string }).OS = previous;
    }
  });

  test('alerts are supported on a native platform', () => {
    expect(alertsSupported()).toBe(true);
  });
});

describe('session-alerts navigation', () => {
  test('a tap on the notification routes to that session', () => {
    subscribeSessionAlertNavigation();
    expect(responseListenerMock).toHaveBeenCalledTimes(1);
    const handler = responseListenerMock.mock.calls[0][0] as (
      response: { notification: { request: { content: { data: unknown } } } }
    ) => void;

    handler({ notification: { request: { content: { data: { sessionId: 's9' } } } } });
    expect(pushMock).toHaveBeenCalledWith({ pathname: '/session/[id]', params: { id: 's9' } });

    // A response without a session id must not navigate anywhere.
    pushMock.mockClear();
    handler({ notification: { request: { content: { data: {} } } } });
    expect(pushMock).not.toHaveBeenCalled();
  });
});

describe('session-alerts web fallback', () => {
  test('every web call is a silent no-op and never reaches the native API', async () => {
    expect(sessionAlertsWeb.alertsSupported()).toBe(false);
    await expect(sessionAlertsWeb.setupSessionAlerts()).resolves.toBeUndefined();
    await expect(
      sessionAlertsWeb.scheduleSessionEndAlert({
        sessionId: 's1',
        plannedEndMs: futureMs(),
        workItemTitle: 'A',
      })
    ).resolves.toBeUndefined();
    await expect(sessionAlertsWeb.cancelSessionEndAlert()).resolves.toBeUndefined();
    await expect(sessionAlertsWeb.requestSessionAlertPermission()).resolves.toBe(false);
    await expect(sessionAlertsWeb.readSessionAlertDecision()).resolves.toBe('undecided');
    expect(typeof sessionAlertsWeb.subscribeSessionAlertNavigation()).toBe('function');
    expect(scheduleMock).not.toHaveBeenCalled();
    expect(cancelAllMock).not.toHaveBeenCalled();
  });
});
