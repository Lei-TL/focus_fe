import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  addNotificationResponseReceivedListener,
  cancelAllScheduledNotificationsAsync,
  cancelScheduledNotificationAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';

// Local, out-of-app cue for the moment a focus session reaches its planned end.
// Everything here is best-effort: a denied permission, a throwing native call or
// a device without notification support must never crash the app or block a
// session. The in-app overtime panel is the fallback, so every failure is
// swallowed and only the happy path schedules anything.
//
// This is the native implementation. On web the bundler resolves the sibling
// `session-alerts.web.ts` first (Metro tries `*.web.ts` before `*.ts`), so this
// module — and the `expo-notifications` / `expo-haptics` imports it pulls in —
// never reach the web bundle.

/** Stable Android channel for the single session-end notification. */
export const SESSION_END_CHANNEL_ID = 'session-end';
/** Where the one-per-install permission choice is persisted. */
export const SESSION_ALERTS_DECISION_KEY = 'focus.sessionAlertsDecision';
/** Where the identifier of the one alert this app owns is persisted. */
export const SESSION_ALERT_RECORD_KEY = 'focus.sessionEndAlert';

/** Longest work-item title shown in the notification body. */
const MAX_ALERT_TITLE_CHARS = 48;

export type SessionAlertDecision = 'undecided' | 'granted' | 'declined';

export type ScheduleSessionEndAlertInput = {
  sessionId: string;
  /** Device wall-clock millisecond the notification should fire at. */
  plannedEndMs: number;
  workItemTitle: string;
};

type AlertRecord = { sessionId: string; notificationId: string };

// `none` proves no alert of ours is recorded, `unreadable` means the record
// exists but carries no usable identifier (missing, empty or broken storage).
type AlertLookup =
  | { status: 'known'; record: AlertRecord }
  | { status: 'none' }
  | { status: 'unreadable' };

let handlerInstalled = false;
let androidChannelReady = false;
// Monotonic token: only the newest schedule/cancel request may leave an alert
// behind, so a request that loses the race removes what it created instead of
// stacking a second cue.
let alertRequestToken = 0;

/** Whether this platform can present a session-end cue at all (web cannot). */
export function alertsSupported(): boolean {
  return Platform.OS !== 'web';
}

async function persistDecision(decision: SessionAlertDecision): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSION_ALERTS_DECISION_KEY, decision);
  } catch {
    // A preference we cannot store only risks asking again; it must never throw.
  }
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android' || androidChannelReady) {
    return;
  }
  try {
    // The channel is created before any permission request or schedule as a
    // defensive ordering choice: one named channel with DEFAULT importance (the
    // documented default sound and vibration) always exists for the alert this
    // module schedules, whatever the platform does with an empty channel list.
    await setNotificationChannelAsync(SESSION_END_CHANNEL_ID, {
      name: 'Hoàn thành phiên tập trung',
      importance: AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
    });
    androidChannelReady = true;
  } catch {
    // Channel creation is best-effort; scheduling stays guarded downstream.
  }
}

/**
 * Register the foreground handler (present the banner while the app is open and
 * fire a haptic at delivery) and the Android channel. Idempotent; safe to call
 * on every provider mount.
 */
export async function setupSessionAlerts(): Promise<void> {
  try {
    if (!handlerInstalled) {
      setNotificationHandler({
        // shouldShowBanner / shouldShowList replace the removed shouldShowAlert
        // in SDK 58; the handler must resolve within 3s, so the haptic is fired
        // without awaiting it here.
        handleNotification: async () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
            () => undefined
          );
          return {
            shouldPlaySound: true,
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
          };
        },
      });
      handlerInstalled = true;
    }
    await ensureAndroidChannel();
  } catch {
    // Installing the handler is best-effort.
  }
}

export async function readSessionAlertDecision(): Promise<SessionAlertDecision> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_ALERTS_DECISION_KEY);
    if (raw === 'granted' || raw === 'declined') {
      return raw;
    }
    return 'undecided';
  } catch {
    return 'undecided';
  }
}

/**
 * Ask the OS for notification permission and persist the outcome, so the prompt
 * is shown at most once per install. Android gets the channel first (a defensive
 * ordering choice, see `ensureAndroidChannel`); iOS only ever reaches here
 * through the in-app rationale.
 * Never rejects: a throw is treated as a decline.
 */
export async function requestSessionAlertPermission(): Promise<boolean> {
  try {
    await ensureAndroidChannel();
    const response = await requestPermissionsAsync();
    const granted = Boolean(response && response.granted);
    await persistDecision(granted ? 'granted' : 'declined');
    return granted;
  } catch {
    await persistDecision('declined');
    return false;
  }
}

/** Record an explicit "not now" without touching the native permission API. */
export async function recordSessionAlertDeclined(): Promise<void> {
  await persistDecision('declined');
}

async function readAlertRecord(): Promise<AlertLookup> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_ALERT_RECORD_KEY);
    if (raw === null || raw.trim() === '') {
      return { status: 'none' };
    }
    const parsed = JSON.parse(raw) as Partial<AlertRecord> | null;
    if (parsed === null || typeof parsed.notificationId !== 'string' || !parsed.notificationId) {
      return { status: 'unreadable' };
    }
    return {
      status: 'known',
      record: {
        sessionId: typeof parsed.sessionId === 'string' ? parsed.sessionId : '',
        notificationId: parsed.notificationId,
      },
    };
  } catch {
    return { status: 'unreadable' };
  }
}

/** Best-effort write of the owned-alert record; a failure must never throw. */
async function writeAlertRecord(record: AlertRecord | null): Promise<void> {
  try {
    if (record === null) {
      await AsyncStorage.removeItem(SESSION_ALERT_RECORD_KEY);
    } else {
      await AsyncStorage.setItem(SESSION_ALERT_RECORD_KEY, JSON.stringify(record));
    }
  } catch {
    // Losing the identifier costs at most one stale alert, which the next
    // restore path replaces; it must never break a running session.
  }
}

async function cancelByIdentifier(notificationId: string): Promise<void> {
  try {
    await cancelScheduledNotificationAsync(notificationId);
  } catch {
    // An identifier whose alert already fired or was removed natively is
    // exactly the end state we asked for.
  }
}

/**
 * Remove the alert this module owns. A recorded identifier is cancelled by that
 * identifier, so no other scheduled notification of the app is touched; the
 * app-wide call is only the bounded fallback for a record we cannot read.
 */
async function clearOwnedAlert(): Promise<void> {
  const lookup = await readAlertRecord();
  if (lookup.status === 'none') {
    return;
  }
  if (lookup.status === 'known') {
    await cancelByIdentifier(lookup.record.notificationId);
  } else {
    await cancelAllScheduledNotificationsAsync().catch(() => undefined);
  }
  await writeAlertRecord(null);
}

/** Notification body: the work item title, capped, with a calm fallback. */
function alertBody(workItemTitle: string): string {
  const trimmed = workItemTitle.trim();
  const title = trimmed === '' ? 'Phiên tập trung' : trimmed;
  const short =
    title.length > MAX_ALERT_TITLE_CHARS
      ? `${title.slice(0, MAX_ALERT_TITLE_CHARS - 1).trimEnd()}…`
      : title;
  return `${short} · phiên đang mở`;
}

/**
 * Schedule (or reschedule) the single session-end alert. The alert already owned
 * is cancelled by its stored identifier before the new one is armed, and the
 * identifier returned here is persisted so a later cancel or reschedule can
 * target it. The two steps are not atomic: if the process dies in between, the
 * next cold-start restore re-schedules from the server anchor, so the app still
 * converges on exactly one alert. A planned end that is not in the future is
 * ignored: the overtime panel already covers it.
 */
export async function scheduleSessionEndAlert(
  input: ScheduleSessionEndAlertInput
): Promise<void> {
  const request = ++alertRequestToken;
  try {
    const { sessionId, plannedEndMs, workItemTitle } = input;
    if (!Number.isFinite(plannedEndMs) || plannedEndMs <= Date.now()) {
      return;
    }
    await clearOwnedAlert();
    if (request !== alertRequestToken) {
      // A newer schedule or a cancel took over while this request was awaiting.
      return;
    }
    const notificationId = await scheduleNotificationAsync({
      content: {
        title: 'Đã hết thời gian dự kiến',
        body: alertBody(workItemTitle),
        data: { sessionId },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: new Date(plannedEndMs),
      },
    });
    if (request !== alertRequestToken) {
      // Superseded mid-schedule: drop what we just created so the newer request
      // stays the only alert, and do not overwrite its record.
      await cancelByIdentifier(notificationId);
      return;
    }
    await writeAlertRecord({ sessionId, notificationId });
  } catch {
    // Scheduling is best-effort; the in-app overtime panel remains the fallback.
  }
}

/** Cancel the session-end cue when a session ends, is cancelled or disappears. */
export async function cancelSessionEndAlert(): Promise<void> {
  // Invalidate an in-flight schedule first, so it cannot arm an alert for a
  // session that has already closed.
  alertRequestToken += 1;
  try {
    await clearOwnedAlert();
  } catch {
    // Nothing to cancel; the absence of the cue is the desired end state.
  }
}

/**
 * Subscribe once to notification taps so opening the notification lands the user
 * on the session screen. Returns an unsubscribe function for the owning effect.
 */
export function subscribeSessionAlertNavigation(): () => void {
  try {
    const subscription = addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data as
        | { sessionId?: unknown }
        | undefined;
      const sessionId = typeof data?.sessionId === 'string' ? data.sessionId : null;
      if (sessionId) {
        router.push({ pathname: '/session/[id]', params: { id: sessionId } });
      }
    });
    return () => subscription.remove();
  } catch {
    return () => undefined;
  }
}
