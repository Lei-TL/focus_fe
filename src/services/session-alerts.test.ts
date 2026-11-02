import { Platform } from 'react-native';

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { router } from 'expo-router';

import {
  SESSION_ALERTS_DECISION_KEY,
  SESSION_ALERT_RECORD_KEY,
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
// the same mock with per-test implementations so the storage-backed decision and
// the stored alert identifier are observable and the notification calls are
// assertable.
// A small in-memory store stands behind AsyncStorage so an identifier written by
// one call really round-trips into the next one.
const memoryStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  },
}));

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

const scheduleMock = Notifications.scheduleNotificationAsync as jest.Mock;
const cancelByIdMock = Notifications.cancelScheduledNotificationAsync as jest.Mock;
const cancelAllMock = Notifications.cancelAllScheduledNotificationsAsync as jest.Mock;
const requestPermissionMock = Notifications.requestPermissionsAsync as jest.Mock;
const responseListenerMock = Notifications.addNotificationResponseReceivedListener as jest.Mock;
const pushMock = router.push as jest.Mock;
const storage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
  removeItem: jest.Mock;
};

const futureMs = () => Date.now() + 45 * 60 * 1000;

function storedRecord(): { sessionId: string; notificationId: string } | null {
  const raw = memoryStore.get(SESSION_ALERT_RECORD_KEY);
  return raw === undefined ? null : (JSON.parse(raw) as { sessionId: string; notificationId: string });
}

beforeEach(async () => {
  jest.clearAllMocks();
  memoryStore.clear();
  storage.getItem.mockImplementation((key: string) =>
    Promise.resolve(memoryStore.get(key) ?? null)
  );
  storage.setItem.mockImplementation((key: string, value: string) => {
    memoryStore.set(key, value);
    return Promise.resolve();
  });
  storage.removeItem.mockImplementation((key: string) => {
    memoryStore.delete(key);
    return Promise.resolve();
  });
  scheduleMock.mockResolvedValue('scheduled-id');
  cancelByIdMock.mockResolvedValue(undefined);
  cancelAllMock.mockResolvedValue(undefined);
  requestPermissionMock.mockResolvedValue({ granted: false });
  // Drop any alert a previous test left recorded, so each test starts from
  // "nothing is scheduled and no identifier is stored".
  await cancelSessionEndAlert();
  jest.clearAllMocks();
  memoryStore.clear();
});

describe('session-alerts scheduling', () => {
  test('schedules a date trigger with the session payload and records its identifier', async () => {
    const plannedEndMs = futureMs();

    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs,
      workItemTitle: 'Việc chính',
    });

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
    // The identifier the native call returns is stored, keyed with the session
    // it belongs to, so a later cancel can target this exact alert.
    expect(storedRecord()).toEqual({ sessionId: 's1', notificationId: 'scheduled-id' });
  });

  test('reschedules by cancelling only the stored identifier, never app-wide', async () => {
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc A',
    });
    scheduleMock.mockResolvedValue('second-id');
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc A',
    });

    expect(cancelByIdMock).toHaveBeenCalledTimes(1);
    expect(cancelByIdMock).toHaveBeenCalledWith('scheduled-id');
    expect(cancelAllMock).not.toHaveBeenCalled();
    expect(scheduleMock).toHaveBeenCalledTimes(2);
    expect(storedRecord()).toEqual({ sessionId: 's1', notificationId: 'second-id' });
  });

  test('a restore after a crash between cancel and schedule still leaves one alert', async () => {
    // A previous run cancelled the alert and died before storing the new
    // identifier: the record points at an alert that no longer exists.
    memoryStore.set(
      SESSION_ALERT_RECORD_KEY,
      JSON.stringify({ sessionId: 's0', notificationId: 'orphan-id' })
    );
    cancelByIdMock.mockRejectedValue(new Error('notification already removed'));

    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc A',
    });

    expect(cancelByIdMock).toHaveBeenCalledWith('orphan-id');
    expect(cancelAllMock).not.toHaveBeenCalled();
    expect(scheduleMock).toHaveBeenCalledTimes(1);
    expect(storedRecord()).toEqual({ sessionId: 's1', notificationId: 'scheduled-id' });
  });

  test('keeps the app-wide cancel only as the fallback for an unreadable record', async () => {
    // Cold start with a record the service cannot read: no identifier to target,
    // so the bounded fallback is what preserves the single-alert invariant.
    memoryStore.set(SESSION_ALERT_RECORD_KEY, 'not-json-at-all');

    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc A',
    });

    expect(cancelAllMock).toHaveBeenCalledTimes(1);
    expect(cancelByIdMock).not.toHaveBeenCalled();
    expect(scheduleMock).toHaveBeenCalledTimes(1);
    expect(storedRecord()).toEqual({ sessionId: 's1', notificationId: 'scheduled-id' });
  });

  test('a storage failure with no record falls back to the app-wide cancel', async () => {
    storage.getItem.mockRejectedValue(new Error('storage unavailable'));

    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc A',
    });

    expect(cancelAllMock).toHaveBeenCalledTimes(1);
    expect(scheduleMock).toHaveBeenCalledTimes(1);
  });

  test('a cancel that lands while a schedule is in flight leaves no orphan alert', async () => {
    let releaseSchedule: (id: string) => void = () => undefined;
    scheduleMock.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          releaseSchedule = resolve;
        })
    );

    const scheduling = scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc A',
    });
    // Let the request reach the pending native call, then close the session.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(scheduleMock).toHaveBeenCalledTimes(1);
    await cancelSessionEndAlert();
    releaseSchedule('late-id');
    await scheduling;

    // The superseded request removes what it created and does not rewrite the
    // cleared record, so a closed session cannot leave a cue behind.
    expect(cancelByIdMock).toHaveBeenCalledWith('late-id');
    expect(storedRecord()).toBeNull();
  });

  test('skips a planned end that is already in the past when nothing is armed', async () => {
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: Date.now() - 1000,
      workItemTitle: 'Việc chính',
    });

    expect(scheduleMock).not.toHaveBeenCalled();
    expect(cancelByIdMock).not.toHaveBeenCalled();
    expect(cancelAllMock).not.toHaveBeenCalled();
  });

  test('a planned end moved into the past clears the alert owned before it', async () => {
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc chính',
    });

    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: Date.now() - 1000,
      workItemTitle: 'Việc chính',
    });

    // Shortening a session past its own planned end must not leave the previous
    // cue armed, or it fires at the old time while the session runs over. The
    // overtime panel covers the past instant instead.
    expect(scheduleMock).toHaveBeenCalledTimes(1);
    expect(cancelByIdMock).toHaveBeenCalledWith('scheduled-id');
    expect(cancelAllMock).not.toHaveBeenCalled();
    expect(storedRecord()).toBeNull();
  });

  test('an identifier storage never got is cancelled from memory, not left armed', async () => {
    // The native schedule succeeds and only the record write fails: the
    // identifier would be unrecoverable after a restart, so the alert is undone
    // from the in-memory mirror rather than kept as an orphan.
    storage.setItem.mockImplementation((key: string, value: string) => {
      if (key === SESSION_ALERT_RECORD_KEY && value.includes('scheduled-id')) {
        return Promise.reject(new Error('storage full'));
      }
      memoryStore.set(key, value);
      return Promise.resolve();
    });

    await expect(
      scheduleSessionEndAlert({
        sessionId: 's1',
        plannedEndMs: futureMs(),
        workItemTitle: 'Việc A',
      })
    ).resolves.toBeUndefined();

    expect(scheduleMock).toHaveBeenCalledTimes(1);
    expect(cancelByIdMock).toHaveBeenCalledWith('scheduled-id');
    expect(cancelAllMock).not.toHaveBeenCalled();
    expect(storedRecord()).toBeNull();
  });

  test('a lost identifier whose undo also fails stays targeted without any record', async () => {
    // Every record write fails and the first cancel attempt fails too, so the
    // module holds an identifier with no record at all — the state that used to
    // make cleanup early-return and leave an alert that survives the session.
    storage.setItem.mockImplementation((key: string, value: string) => {
      if (key === SESSION_ALERT_RECORD_KEY) {
        return Promise.reject(new Error('storage full'));
      }
      memoryStore.set(key, value);
      return Promise.resolve();
    });
    cancelByIdMock.mockRejectedValueOnce(new Error('cancel failed'));

    await expect(
      scheduleSessionEndAlert({
        sessionId: 's1',
        plannedEndMs: futureMs(),
        workItemTitle: 'Việc A',
      })
    ).resolves.toBeUndefined();
    expect(storedRecord()).toBeNull();

    await cancelSessionEndAlert();

    // The retry targets the mirrored identifier by id; the absent record no
    // longer means "nothing to cancel".
    expect(cancelByIdMock).toHaveBeenLastCalledWith('scheduled-id');
    expect(cancelAllMock).not.toHaveBeenCalled();
    expect(storedRecord()).toBeNull();
  });

  test('a record left by a death between schedule and write runs the cancel-all fallback', async () => {
    // What a process death leaves behind when the identifier never reached
    // storage: the alert exists natively, the claim written before arming proves
    // it, and only the app-wide fallback can remove it.
    memoryStore.set(
      SESSION_ALERT_RECORD_KEY,
      JSON.stringify({ sessionId: 's1', notificationId: '' })
    );

    await cancelSessionEndAlert();

    expect(cancelAllMock).toHaveBeenCalledTimes(1);
    expect(cancelByIdMock).not.toHaveBeenCalled();
    expect(storedRecord()).toBeNull();
  });

  test('the record is claimed before the alert is armed, so a death cannot erase it', async () => {
    let releaseSchedule: (id: string) => void = () => undefined;
    scheduleMock.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          releaseSchedule = resolve;
        })
    );

    const scheduling = scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc A',
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    // The native call is still in flight and storage already carries a record
    // without a usable identifier, so dying here leaves the readable `unreadable`
    // state the fallback handles rather than an absent record.
    expect(storedRecord()).toEqual({ sessionId: 's1', notificationId: '' });
    releaseSchedule('scheduled-id');
    await scheduling;

    expect(storedRecord()).toEqual({ sessionId: 's1', notificationId: 'scheduled-id' });
  });

  test('a cancel that starts before a newer schedule cannot erase the newer record', async () => {
    // The request token has to cover the record write, not only the native
    // calls: a delete issued by a superseded cancel would otherwise strand the
    // alert the newer schedule just armed.
    memoryStore.set(
      SESSION_ALERT_RECORD_KEY,
      JSON.stringify({ sessionId: 's1', notificationId: 'old-id' })
    );
    const staleRead = memoryStore.get(SESSION_ALERT_RECORD_KEY) as string;
    let releaseStaleRead: (raw: string) => void = () => undefined;
    storage.getItem.mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          releaseStaleRead = resolve;
        })
    );

    const closing = cancelSessionEndAlert();
    // A new session is armed while the cancel is still awaiting its read.
    await scheduleSessionEndAlert({
      sessionId: 's2',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc B',
    });
    // The cancel now sees the record as it was before the newer write.
    releaseStaleRead(staleRead);
    await closing;

    expect(storedRecord()).toEqual({ sessionId: 's2', notificationId: 'scheduled-id' });
    // Only the newer request touched storage, and it cancelled the old alert
    // itself, so the superseded cancel did nothing at all.
    expect(cancelByIdMock).toHaveBeenCalledTimes(1);
    expect(cancelByIdMock).toHaveBeenCalledWith('old-id');
    expect(cancelAllMock).not.toHaveBeenCalled();
    expect(storage.removeItem).toHaveBeenCalledTimes(1);
  });

  test('cancels the alert by its stored identifier and forgets the record', async () => {
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc chính',
    });

    await expect(cancelSessionEndAlert()).resolves.toBeUndefined();

    expect(cancelByIdMock).toHaveBeenCalledWith('scheduled-id');
    expect(cancelAllMock).not.toHaveBeenCalled();
    expect(storedRecord()).toBeNull();
  });

  test('cancelling twice targets nothing after the record is gone', async () => {
    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: 'Việc chính',
    });
    await cancelSessionEndAlert();
    await cancelSessionEndAlert();

    // Only the first cancel owned an identifier; the second has nothing to do.
    expect(cancelByIdMock).toHaveBeenCalledTimes(1);
    expect(cancelAllMock).not.toHaveBeenCalled();
  });

  test('schedules the alert at the absolute planned end passed by the caller', async () => {
    // The cold-start restore hands over the server-anchored instant; the service
    // must forward it as the actual Date argument, not rebase it on `now`.
    const serverPlannedEnd = Date.parse('2026-10-20T02:58:00.000Z');
    jest
      .spyOn(Date, 'now')
      .mockReturnValue(Date.parse('2026-10-20T01:10:00.000Z') - 45 * 60 * 1000);

    try {
      await scheduleSessionEndAlert({
        sessionId: 's1',
        plannedEndMs: serverPlannedEnd,
        workItemTitle: 'Việc chính',
      });

      const date = scheduleMock.mock.calls[0][0].trigger.date as Date;
      expect(date).toBeInstanceOf(Date);
      expect(date.getTime()).toBe(serverPlannedEnd);
      expect(date.toISOString()).toBe('2026-10-20T02:58:00.000Z');
    } finally {
      jest.restoreAllMocks();
    }
  });

  test('caps an over-long work item title and covers an empty one', async () => {
    const longTitle = 'Làm lại giao diện báo cáo quý cho phòng kinh doanh và tiếp thị khách hàng';

    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: longTitle,
    });
    const capped = scheduleMock.mock.calls[0][0].content.body as string;
    const [titlePart] = capped.split(' · ');
    expect(capped.endsWith('… · phiên đang mở')).toBe(true);
    expect((titlePart ?? '').length).toBeGreaterThan(0);
    expect((titlePart ?? '').length).toBeLessThanOrEqual(48);

    await scheduleSessionEndAlert({
      sessionId: 's1',
      plannedEndMs: futureMs(),
      workItemTitle: '   ',
    });
    expect(scheduleMock.mock.calls[1][0].content.body).toBe('Phiên tập trung · phiên đang mở');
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
    memoryStore.set(SESSION_ALERTS_DECISION_KEY, 'granted');
    await expect(readSessionAlertDecision()).resolves.toBe('granted');

    memoryStore.set(SESSION_ALERTS_DECISION_KEY, 'declined');
    await expect(readSessionAlertDecision()).resolves.toBe('declined');

    memoryStore.delete(SESSION_ALERTS_DECISION_KEY);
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
    expect(cancelByIdMock).not.toHaveBeenCalled();
    expect(cancelAllMock).not.toHaveBeenCalled();
    expect(memoryStore.size).toBe(0);
  });
});
