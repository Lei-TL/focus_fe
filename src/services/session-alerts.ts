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
// exists but carries no usable identifier (missing, empty or broken storage) —
// which is also the state a process death leaves behind, because scheduling
// claims the record with an empty identifier before arming the native alert.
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
// In-process mirror of the identifier held by the persisted record, assigned the
// moment a native schedule resolves. Storage is the only cross-restart memory,
// so every write of it is guarded by this mirror: a write that never lands is
// undone from memory instead of leaving an alert nobody can target.
let ownedAlertId: string | null = null;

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

/**
 * Best-effort write of the owned-alert record. Never throws: a session must not
 * break over storage. The result says whether the identifier is actually
 * recoverable from storage, which is what lets the caller undo a schedule that
 * no later cleanup could target.
 */
async function writeAlertRecord(record: AlertRecord | null): Promise<boolean> {
  try {
    if (record === null) {
      await AsyncStorage.removeItem(SESSION_ALERT_RECORD_KEY);
    } else {
      await AsyncStorage.setItem(SESSION_ALERT_RECORD_KEY, JSON.stringify(record));
    }
    return true;
  } catch {
    return false;
  }
}

/** Cancel one alert by identifier; false means it may still be scheduled. */
async function cancelByIdentifier(notificationId: string): Promise<boolean> {
  try {
    await cancelScheduledNotificationAsync(notificationId);
    return true;
  } catch {
    // An identifier whose alert already fired or was removed natively is
    // exactly the end state we asked for, but the caller cannot tell that apart
    // from a real failure, so it keeps the identifier for the next cleanup.
    return false;
  }
}

/**
 * App-wide cancel, reached only when a record exists without a usable
 * identifier. This is the bounded fallback: this app schedules no other
 * notification, so it can only remove an alert of ours.
 */
async function cancelAllOwnedAlerts(): Promise<boolean> {
  try {
    await cancelAllScheduledNotificationsAsync();
    return true;
  } catch {
    return false;
  }
}

/**
 * Remove the alert this module owns. A recorded identifier is cancelled by that
 * identifier, so no other scheduled notification of the app is touched; the
 * app-wide call is only the bounded fallback for a record we cannot read. The
 * caller passes its request token: a request that has been superseded must not
 * cancel the newer alert nor erase the record the newer request wrote.
 */
async function clearOwnedAlert(request: number): Promise<void> {
  const lookup = await readAlertRecord();
  if (request !== alertRequestToken) {
    return;
  }
  let notificationId: string | null = null;
  if (lookup.status === 'known') {
    notificationId = lookup.record.notificationId;
  } else if (lookup.status === 'none') {
    // No record, but this instance may still hold the identifier of an alert
    // whose write never landed.
    notificationId = ownedAlertId;
  }
  if (lookup.status === 'none' && notificationId === null) {
    // Nothing of ours is armed, and that is provable rather than assumed: every
    // alert this instance scheduled is mirrored in memory until it is cancelled,
    // and a death between the native schedule and the record write leaves the
    // claim marker behind, which reads as `unreadable`, not as an absent record.
    return;
  }
  let released: boolean;
  if (notificationId === null) {
    released = await cancelAllOwnedAlerts();
  } else {
    released = await cancelByIdentifier(notificationId);
  }
  if (!released) {
    // Keep the mirror and the record so the next cleanup retries this exact
    // identifier; dropping it here is what would make the alert permanent.
    return;
  }
  if (request !== alertRequestToken) {
    // Superseded while cancelling: the newer request owns the record now and has
    // cleared what it needed to, so this one writes nothing.
    return;
  }
  ownedAlertId = null;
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
 * target it. A planned end that is not in the future arms nothing — the overtime
 * panel already covers it — but it still clears the alert owned before this
 * call, otherwise that alert would fire at the old time while the session runs
 * over.
 */
export async function scheduleSessionEndAlert(
  input: ScheduleSessionEndAlertInput
): Promise<void> {
  const request = ++alertRequestToken;
  try {
    const { sessionId, plannedEndMs, workItemTitle } = input;
    await clearOwnedAlert(request);
    if (!Number.isFinite(plannedEndMs) || plannedEndMs <= Date.now()) {
      return;
    }
    if (request !== alertRequestToken) {
      // A newer schedule or a cancel took over while this request was awaiting.
      return;
    }
    // Claim the record with an empty identifier before arming: a death between
    // the native schedule and the write below then leaves a present-but-unusable
    // record, which the next cleanup resolves through the bounded cancel-all
    // fallback instead of early-returning on an absent one.
    await writeAlertRecord({ sessionId, notificationId: '' });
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
    // INVARIANT: no reachable path may leave a scheduled alert that this module
    // cannot later cancel — the identifier is mirrored in memory before it is
    // written, so a record write that fails is undone from the mirror below, and
    // a death here leaves the claim marker above rather than silence.
    ownedAlertId = notificationId;
    if (await writeAlertRecord({ sessionId, notificationId })) {
      return;
    }
    // The identifier is not recoverable from storage, so a restart could not
    // target this alert: undo the schedule from the mirror rather than leave an
    // orphan that fires after the session is over.
    if (await cancelByIdentifier(notificationId)) {
      ownedAlertId = null;
      await writeAlertRecord(null);
    }
  } catch {
    // Scheduling is best-effort; the in-app overtime panel remains the fallback.
    // Any alert this request armed is still targeted by `ownedAlertId` or by the
    // record, so a failure here cannot strand one.
  }
}

/** Cancel the session-end cue when a session ends, is cancelled or disappears. */
export async function cancelSessionEndAlert(): Promise<void> {
  // Invalidate an in-flight schedule first, so it cannot arm an alert for a
  // session that has already closed.
  const request = ++alertRequestToken;
  try {
    await clearOwnedAlert(request);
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
