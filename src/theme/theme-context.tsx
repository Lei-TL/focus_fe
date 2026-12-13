import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type AppColors } from '@/theme/tokens';

export type ThemeMode = 'dark' | 'system';

type AppTheme = {
  mode: ThemeMode;
  colors: AppColors;
  setMode: (mode: ThemeMode) => void;
};

// Isolated controls and previews use the same default as a fresh install.
const ThemeContext = createContext<AppTheme>({
  mode: 'dark',
  colors: darkColors,
  setMode: () => {},
});

export function AppThemeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<ThemeMode>('dark');
  const system = useColorScheme();
  const colors = mode === 'system' && system === 'light' ? lightColors : darkColors;
  const value = useMemo(() => ({ mode, colors, setMode }), [colors, mode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
