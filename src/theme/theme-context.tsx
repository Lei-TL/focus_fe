import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type AppColors } from '@/theme/tokens';

export type ThemeMode = 'auto' | 'light' | 'dark' | 'system';

type AppTheme = {
  mode: ThemeMode;
  colors: AppColors;
  isDark: boolean;
  setMode: (mode: ThemeMode) => void;
};

export function isDaytimeInTimeZone(timeZoneId?: string | null, now = new Date()): boolean {
  let hour: number;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      ...(timeZoneId ? { timeZone: timeZoneId } : {}),
      hour: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const raw = parts.find((p) => p.type === 'hour')?.value;
    const parsed = raw ? Number(raw) : NaN;
    hour = Number.isFinite(parsed) ? parsed % 24 : now.getHours();
  } catch {
    hour = now.getHours();
  }
  return hour >= 6 && hour < 18;
}

// Isolated controls and previews use the same default as a fresh install.
const ThemeContext = createContext<AppTheme>({
  mode: 'auto',
  colors: darkColors,
  isDark: true,
  setMode: () => {},
});

type ThemeProps = PropsWithChildren<{
  mode?: ThemeMode;
  timeZoneId?: string | null;
  onModeChange?: (mode: ThemeMode) => void;
}>;

export function AppThemeProvider({ children, mode: savedMode, timeZoneId, onModeChange }: ThemeProps) {
  const [localMode, setLocalMode] = useState<ThemeMode>('auto');
  const [tick, setTick] = useState(0);
  const mode = savedMode ?? localMode;
  const setMode = onModeChange ?? setLocalMode;
  const system = useColorScheme();

  useEffect(() => {
    if (mode !== 'auto') return;
    const timer = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(timer);
  }, [mode]);

  const colors = useMemo(() => {
    void tick;
    if (mode === 'dark') return darkColors;
    if (mode === 'light') return lightColors;
    if (mode === 'system') return system === 'light' ? lightColors : darkColors;
    return isDaytimeInTimeZone(timeZoneId) ? lightColors : darkColors;
  }, [mode, system, timeZoneId, tick]);

  const isDark = colors === darkColors;
  const value = useMemo(() => ({ mode, colors, isDark, setMode }), [colors, isDark, mode, setMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
