import AsyncStorage from '@react-native-async-storage/async-storage';

import { readPreferences, savePreferences } from '@/services/display-preferences';
import { saveLastDurationMinutes } from '@/services/duration-preference';

const defaults = { theme: 'auto', durationMinutes: null, windEnabled: true, reduceMotion: false };

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

test('each device preference belongs to one user and remains separate from the last start', async () => {
  const prefs = { theme: 'system', durationMinutes: 25, windEnabled: false, reduceMotion: true } as const;
  await savePreferences('user-a', prefs);
  await saveLastDurationMinutes('user-a', 90);
  await expect(readPreferences('user-a')).resolves.toEqual(prefs);
  await expect(readPreferences('user-b')).resolves.toEqual(defaults);
});

test('checks each stored field independently and rejects invalid duration values', async () => {
  jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(JSON.stringify({
    theme: 'light', durationMinutes: 91, windEnabled: false, reduceMotion: 'yes',
  }));
  await expect(readPreferences('a')).resolves.toEqual({ ...defaults, theme: 'light', windEnabled: false });
  jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce('{');
  await expect(readPreferences('a')).resolves.toEqual(defaults);
});

test('storage failures allow the app to keep working', async () => {
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('unavailable'));
  await expect(readPreferences('a')).resolves.toEqual(defaults);
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));
  await expect(savePreferences('a', { ...defaults, theme: 'dark' })).resolves.toBeUndefined();
});
