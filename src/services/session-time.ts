import type { SessionStatus } from '@/core/api/types';

export const MIN_SESSION_MINUTES = 15;
export const MAX_SESSION_MINUTES = 90;
export const DEFAULT_PROFILE_SESSION_MINUTES = 50;
export const SESSION_DURATION_PRESETS = [25, 50, 90] as const;
export const MAX_SESSION_PAUSE_SECONDS = 300;

export type SessionAnchor = {
  serverStartTime: string;
  plannedSeconds: number;
  clockOffsetMs: number;
};

export type SessionTiming = {
  totalSeconds: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  overtimeSeconds: number;
  isOvertime: boolean;
};

export function clampSessionMinutes(value: number | null | undefined): number {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return DEFAULT_PROFILE_SESSION_MINUTES;
  }
  return Math.min(MAX_SESSION_MINUTES, Math.max(MIN_SESSION_MINUTES, Math.round(value)));
}

/** Validate typed input before converting. Only stored defaults may be clamped. */
export function parseSessionMinutes(raw: string): number | null {
  const value = raw.trim();
  if (!/^\d+$/.test(value)) return null;
  const minutes = Number(value);
  return minutes >= MIN_SESSION_MINUTES && minutes <= MAX_SESSION_MINUTES ? minutes : null;
}

export function minutesToPlannedSeconds(minutes: number): number {
  return clampSessionMinutes(minutes) * 60;
}

// Server time is authoritative. At the moment a response arrives we don't know
// the one-way network latency, so we approximate:
//   offset = serverTimestamp - deviceNow
// For /sessions/start the server timestamp is serverStartTime (the session was
// just created), so this treats the response as arriving instantly. The error is
// therefore the request/response latency, which is small and acceptable here.
// Every clock tick later uses deviceNow + offset against serverStartTime, so the
// display never decrements a local counter and cannot drift while backgrounded.
export function estimateClockOffset(serverTimestamp: string, receivedAtDeviceMs: number): number {
  const serverMs = Date.parse(serverTimestamp);
  if (Number.isNaN(serverMs) || !Number.isFinite(receivedAtDeviceMs)) {
    return 0;
  }
  return serverMs - receivedAtDeviceMs;
}

export function computeSessionTiming(
  anchor: SessionAnchor,
  deviceNowMs: number,
  pausedSeconds = 0
): SessionTiming {
  const totalSeconds = Math.max(0, Math.floor(anchor.plannedSeconds));
  const startMs = Date.parse(anchor.serverStartTime);
  const serverNowMs = deviceNowMs + anchor.clockOffsetMs;
  const elapsedMs = Number.isNaN(startMs) ? 0 : Math.max(0, serverNowMs - startMs);
  const rawElapsedSeconds = Math.floor(elapsedMs / 1000);
  const pauseDeduction = Number.isFinite(pausedSeconds) ? Math.max(0, Math.floor(pausedSeconds)) : 0;
  const elapsedSeconds = Math.max(0, rawElapsedSeconds - pauseDeduction);
  const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);
  const overtimeSeconds = Math.max(0, elapsedSeconds - totalSeconds);

  return {
    totalSeconds,
    elapsedSeconds,
    remainingSeconds,
    overtimeSeconds,
    isOvertime: overtimeSeconds > 0,
  };
}

export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatSessionTimer(timing: SessionTiming): string {
  return timing.isOvertime
    ? `+${formatDuration(timing.overtimeSeconds)}`
    : formatDuration(timing.remainingSeconds);
}

/**
 * Local-clock estimate for the end of a session that starts now. The server
 * remains the authority for session timing; this is only shown to the user.
 */
export function formatPlannedEnd(start: Date, minutes: number): string {
  const safeMinutes = Number.isFinite(minutes) ? Math.max(0, minutes) : 0;
  const end = new Date(start.getTime() + safeMinutes * 60_000);
  return `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
}

export function formatSessionStatus(status: SessionStatus): string {
  switch (status) {
    case 'Active':
      return 'Đang chạy';
    case 'Completed':
      return 'Hoàn thành';
    case 'Cancelled':
      return 'Đã hủy';
    default:
      // A status this build does not know must not be presented as a running
      // session; say it is unknown instead of guessing.
      return 'Không xác định';
  }
}
