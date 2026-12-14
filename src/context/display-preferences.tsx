import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo } from 'react-native';

import { defaultPreferences, readPreferences, savePreferences, type DisplayPreferences } from '@/services/display-preferences';
import { AppThemeProvider, type ThemeMode } from '@/theme/theme-context';

type DisplaySettings = {
  ready: boolean;
  durationMinutes: number | null;
  windEnabled: boolean;
  reduceMotion: boolean;
  systemReduceMotion: boolean;
  setDurationMinutes: (minutes: number | null) => void;
  setWindEnabled: (enabled: boolean) => void;
  setReduceMotion: (enabled: boolean) => void;
};
const PreferencesContext = createContext<DisplaySettings | null>(null);
type AccountProps = PropsWithChildren<{ userId: string | null; timeZoneId?: string | null }>;

function useSystemReduceMotion() {
  // Stay still until the initial read resolves. A newer live event takes priority.
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let initial = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      initial = false;
      setReduced(value);
    });
    void Promise.resolve().then(() => AccessibilityInfo.isReduceMotionEnabled())
      .then(value => { if (initial) setReduced(value); })
      .catch(() => {});
    return () => {
      initial = false;
      subscription?.remove();
    };
  }, []);
  return reduced;
}

function AccountPreferences({ userId, timeZoneId, children }: AccountProps) {
  const systemReduceMotion = useSystemReduceMotion();
  const [saved, setSaved] = useState<DisplayPreferences | null>(userId ? null : defaultPreferences);
  const [changes, setChanges] = useState<Partial<DisplayPreferences> | null>(null);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    void readPreferences(userId).then(result => { if (active) setSaved(result); });
    return () => { active = false; };
  }, [userId]);

  const preferences = useMemo(() => ({ ...(saved ?? defaultPreferences), ...changes }), [saved, changes]);
  useEffect(() => {
    if (userId && saved && changes) void savePreferences(userId, preferences);
  }, [userId, saved, changes, preferences]);

  const setMode = useCallback((theme: ThemeMode) => setChanges(prev => ({ ...prev, theme })), []);
  const ready = saved !== null;
  const reduceMotion = systemReduceMotion || preferences.reduceMotion;
  const value = useMemo<DisplaySettings>(() => ({
    ready,
    durationMinutes: preferences.durationMinutes,
    windEnabled: ready && !reduceMotion && preferences.windEnabled,
    reduceMotion,
    systemReduceMotion,
    setDurationMinutes: durationMinutes => setChanges(prev => ({ ...prev, durationMinutes })),
    setWindEnabled: windEnabled => setChanges(prev => ({ ...prev, windEnabled })),
    setReduceMotion: reduceMotion => setChanges(prev => ({ ...prev, reduceMotion })),
  }), [preferences, ready, reduceMotion, systemReduceMotion]);
  return (
    <PreferencesContext.Provider value={value}>
      <AppThemeProvider mode={preferences.theme} onModeChange={setMode} timeZoneId={timeZoneId}>{children}</AppThemeProvider>
    </PreferencesContext.Provider>
  );
}

export function DisplayPreferencesProvider(props: AccountProps) {
  // A direct account switch must reset session and navigation state too.
  return <AccountPreferences key={props.userId} {...props} />;
}

export function useDisplayPreferences(): DisplaySettings {
  const settings = useContext(PreferencesContext);
  // A standalone screen or preview may not have an authenticated account.
  const [windEnabled, setWindEnabled] = useState(true);
  return settings ?? {
    ...defaultPreferences,
    ready: true,
    windEnabled,
    systemReduceMotion: false,
    setWindEnabled,
    setDurationMinutes: () => {},
    setReduceMotion: () => {},
  };
}
