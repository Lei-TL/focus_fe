import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/context/auth-context';
import { DisplayPreferencesProvider, useDisplayPreferences } from '@/context/display-preferences';
import { SessionProvider } from '@/context/session-context';
import { useAppTheme } from '@/theme/theme-context';
import { darkColors } from '@/theme/tokens';

function RootNavigator() {
  const { colors } = useAppTheme();
  const { reduceMotion } = useDisplayPreferences();
  const { status } = useAuth();
  const signedIn = status === 'signedIn';
  const showAuth = status === 'signedOut' || status === 'retryableError';

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? 'none' : 'default',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Protected guard={showAuth}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="garden-sessions" />
        <Stack.Screen name="session/[id]" />
      </Stack.Protected>
    </Stack>
  );
}

function AppShell() {
  const { colors } = useAppTheme();
  const isDark = colors === darkColors;
  const navigation = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        primary: colors.primary,
        notification: colors.danger,
      },
    };
  }, [colors, isDark]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.backgroundColor = colors.background;
    document.body.style.backgroundColor = colors.background;
    let styleEl = document.getElementById('focus-web-craft') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'focus-web-craft';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `
      :root { color-scheme: ${isDark ? 'dark' : 'light'}; }
      ::selection { background: ${isDark ? 'rgba(244, 184, 106, 0.28)' : 'rgba(194, 116, 34, 0.22)'}; color: ${colors.text}; }
      ::-webkit-scrollbar { width: 6px; height: 6px; }
      ::-webkit-scrollbar-track { background: transparent; }
      ::-webkit-scrollbar-thumb { background: ${isDark ? 'rgba(186, 214, 247, 0.16)' : 'rgba(29, 52, 66, 0.16)'}; border-radius: 999px; }
      ::-webkit-scrollbar-thumb:hover { background: ${isDark ? 'rgba(186, 214, 247, 0.28)' : 'rgba(29, 52, 66, 0.28)'}; }
    `;
  }, [colors, isDark]);

  return (
    <SafeAreaProvider style={{ backgroundColor: colors.background }}>
      <ThemeProvider value={navigation}>
        <StatusBar style={navigation.dark ? 'light' : 'dark'} />
        <SessionProvider>
          <RootNavigator />
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AccountShell() {
  const { profile, status } = useAuth();
  const userId = status === 'signedIn' ? profile?.id ?? null : null;
  return (
    <DisplayPreferencesProvider timeZoneId={profile?.timeZoneId ?? null} userId={userId}>
      <AppShell />
    </DisplayPreferencesProvider>
  );
}

export default function RootLayout() {
  // Loading is intentionally not gated: if the font ever fails, the app keeps
  // running with the system font instead of showing a dead splash screen.
  useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  return (
    <AuthProvider>
      <AccountShell />
    </AuthProvider>
  );
}
