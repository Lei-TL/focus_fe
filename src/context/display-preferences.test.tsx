import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';

import { DisplayPreferencesProvider, useDisplayPreferences } from '@/context/display-preferences';
import { readPreferences, savePreferences } from '@/services/display-preferences';
import { useAppTheme } from '@/theme/theme-context';

function Preview() {
  const { ready, durationMinutes, windEnabled, reduceMotion } = useDisplayPreferences();
  const { mode } = useAppTheme();
  return <Text>{ready ? [mode, durationMinutes ?? 50, windEnabled, reduceMotion].join(' ') : 'loading'}</Text>;
}

function view(userId: string) {
  return <DisplayPreferencesProvider userId={userId}><Preview /></DisplayPreferencesProvider>;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});
afterEach(() => jest.restoreAllMocks());

test('switchAccountDuringRead', async () => {
  let finishA!: (stored: string) => void;
  const delayed = new Promise<string>(resolve => { finishA = resolve; });
  jest.mocked(AsyncStorage.getItem).mockReturnValueOnce(delayed);
  const { rerender } = render(view('a'));
  rerender(view('b'));
  await screen.findByText('auto 50 true false');
  await act(async () => finishA(JSON.stringify({ theme: 'system', durationMinutes: 25 })));
  expect(screen.getByText('auto 50 true false')).toBeTruthy();
  expect((await readPreferences('b')).durationMinutes).toBeNull();
});

test('systemReduceMotionWins, even if an older initial system read resolves later', async () => {
  let finish!: (value: boolean) => void;
  const delayed = new Promise<boolean>(resolve => { finish = resolve; });
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockReturnValueOnce(delayed);
  let change!: (value: boolean) => void;
  const remove = jest.fn();
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((name, handler) => {
    if (name === 'reduceMotionChanged') change = handler as typeof change;
    return { remove };
  });
  await savePreferences('a', { theme: 'system', durationMinutes: 25, windEnabled: true, reduceMotion: false });
  const { unmount } = render(view('a'));
  await act(async () => { change(true); finish(false); });
  await waitFor(() => expect(screen.getByText('system 25 false true')).toBeTruthy());
  act(() => change(false));
  expect(screen.getByText('system 25 true false')).toBeTruthy();
  expect((await readPreferences('a')).windEnabled).toBe(true);
  unmount();
  expect(remove).toHaveBeenCalled();
});
