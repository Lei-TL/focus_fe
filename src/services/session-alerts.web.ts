import type {
  ScheduleSessionEndAlertInput,
  SessionAlertDecision,
} from './session-alerts';

// Web implementation of the session-end cue. Metro resolves this file for
// `@/services/session-alerts` on the web platform (`*.web.ts` before `*.ts`), so
// the native package — whose entry calls requireNativeModule — never enters the
// web bundle. This file deliberately imports NOTHING native. Every call is a
// silent no-op and the in-app overtime panel is the fallback, exactly as on a
// device where the permission was denied. The type-only import below is erased
// at build time and pulls no runtime dependency.

export type { ScheduleSessionEndAlertInput, SessionAlertDecision } from './session-alerts';

export const SESSION_END_CHANNEL_ID = 'session-end';
export const SESSION_ALERTS_DECISION_KEY = 'focus.sessionAlertsDecision';
export const SESSION_ALERT_RECORD_KEY = 'focus.sessionEndAlert';

/** The web platform cannot present a native notification. */
export function alertsSupported(): boolean {
  return false;
}

export async function setupSessionAlerts(): Promise<void> {
  return undefined;
}

export async function readSessionAlertDecision(): Promise<SessionAlertDecision> {
  return 'undecided';
}

export async function requestSessionAlertPermission(): Promise<boolean> {
  return false;
}

export async function recordSessionAlertDeclined(): Promise<void> {
  return undefined;
}

export async function scheduleSessionEndAlert(
  _input: ScheduleSessionEndAlertInput
): Promise<void> {
  return undefined;
}

export async function cancelSessionEndAlert(): Promise<void> {
  return undefined;
}

export function subscribeSessionAlertNavigation(): () => void {
  return () => undefined;
}
