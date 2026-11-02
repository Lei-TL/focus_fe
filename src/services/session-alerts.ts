import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  AndroidImportance,
  SchedulableTriggerInputTypes,
  addNotificationResponseReceivedListener,
  cancelAllScheduledNotificationsAsync,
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
// This is the native implementation. On web the bundler picks the sibling
// `session-alerts.web.ts` (expo-notifications has no web implementation and its
// `build/index.js` requireNativeModule would throw at import), so this module —
// and the `expo-notifications` / `expo-haptics` imports it pulls in — never
// reach the web bundle.

/** Stable Android channel for the single session-end notification. */
export const SESSION_END_CHANNEL_ID = 'session-end';
/** Where the one-per-install permission choice is persisted. */
export const SESSION_ALERTS_DECISION_KEY = 'focus.sessionAlertsDecision';

export type SessionAlertDecision = 'undecided' | 'granted' | 'declined';

export type ScheduleSessionEndAlertInput = {
  sessionId: string;
  /** Device wall-clock millisecond the notification should fire at. */
  plannedEndMs: number;
  workItemTitle: string;
};

let handlerInstalled = false;
let androidChannelReady = false;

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
    // The v58 docs note that on Android 13+ the permission prompt will not appear
    // until at least one notification channel exists, so it is created before any
    // request. DEFAULT importance carries the default sound and vibration.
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
 * is shown at most once per install. Android creates the channel first (the
 * prompt needs it); iOS only ever reaches here through the in-app rationale.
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

/**
 * Schedule (or reschedule) the single session-end notification. Cancelling all
 * previously scheduled notifications first makes this idempotent across a
 * cold-start restore, so a restore cannot stack duplicates. A planned end that
 * is not in the future is ignored: the overtime panel already covers it.
 */
export async function scheduleSessionEndAlert(
  input: ScheduleSessionEndAlertInput
): Promise<void> {
  try {
    const { sessionId, plannedEndMs, workItemTitle } = input;
    if (!Number.isFinite(plannedEndMs) || plannedEndMs <= Date.now()) {
      return;
    }
    await cancelAllScheduledNotificationsAsync();
    await scheduleNotificationAsync({
      content: {
        title: 'Đã hết thời gian dự kiến',
        body: `${workItemTitle} · phiên đang mở`,
        data: { sessionId },
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date: new Date(plannedEndMs),
      },
    });
  } catch {
    // Scheduling is best-effort; the in-app overtime panel remains the fallback.
  }
}

/** Cancel the session-end cue when a session ends, is cancelled or disappears. */
export async function cancelSessionEndAlert(): Promise<void> {
  try {
    await cancelAllScheduledNotificationsAsync();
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
