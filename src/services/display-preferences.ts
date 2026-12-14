import AsyncStorage from '@react-native-async-storage/async-storage';

import { clampSessionMinutes } from '@/services/session-time';
import type { ThemeMode } from '@/theme/theme-context';

export type DisplayPreferences = {
  theme: ThemeMode;
  durationMinutes: number | null;
  windEnabled: boolean;
  reduceMotion: boolean;
};

export const defaultPreferences: DisplayPreferences = {
  theme: 'auto',
  durationMinutes: null,
  windEnabled: true,
  reduceMotion: false,
};

const key = (userId: string) => `focus.displayPreferences.${userId}`;

export async function readPreferences(userId: string): Promise<DisplayPreferences> {
  if (!userId) return defaultPreferences;
  try {
    const raw = await AsyncStorage.getItem(key(userId));
    if (!raw) return defaultPreferences;
    const value = JSON.parse(raw);
    const minutes = value?.durationMinutes;
    const theme: ThemeMode =
      value?.theme === 'light' || value?.theme === 'dark' || value?.theme === 'system' || value?.theme === 'auto'
        ? value.theme
        : 'auto';
    return {
      theme,
      durationMinutes: typeof minutes === 'number' && clampSessionMinutes(minutes) === minutes ? minutes : null,
      windEnabled: value?.windEnabled !== false,
      reduceMotion: value?.reduceMotion === true,
    };
  } catch {
    return defaultPreferences;
  }
}

export async function savePreferences(userId: string, preferences: DisplayPreferences): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(key(userId), JSON.stringify(preferences));
  } catch {
    // Keep the current choices in memory if device storage is unavailable.
  }
}
