import AsyncStorage from '@react-native-async-storage/async-storage';

import { clampSessionMinutes } from '@/services/session-time';

/** Last duration that actually started a session, kept across app launches. */
export const LAST_DURATION_MINUTES_KEY = 'focus.lastDurationMinutes';

/**
 * Best-effort read: storage failures and malformed values fall back to the
 * profile default instead of blocking the setup sheet.
 */
export async function readLastDurationMinutes(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_DURATION_MINUTES_KEY);
    if (raw === null || raw.trim() === '') {
      return null;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
      return null;
    }
    return clampSessionMinutes(parsed);
  } catch {
    return null;
  }
}

/**
 * Best-effort write: a missing preference must never make a successful start
 * look like a failure to the user.
 */
export async function saveLastDurationMinutes(minutes: number): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_DURATION_MINUTES_KEY, String(clampSessionMinutes(minutes)));
  } catch {
    // Ignored on purpose; the preference is a convenience, not session data.
  }
}
