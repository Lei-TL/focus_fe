import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
  BeVietnamPro_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/be-vietnam-pro';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useMemo } from 'react';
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
        <Stack.Screen name="session/[id]" />
      </Stack.Protected>
    </Stack>
  );
}

function AppShell() {
  const { colors } = useAppTheme();
  const navigation = useMemo(() => {
    const base = colors === darkColors ? DarkTheme : DefaultTheme;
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
  }, [colors]);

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
    <DisplayPreferencesProvider userId={userId}>
      <AppShell />
    </DisplayPreferencesProvider>
  );
}

export default function RootLayout() {
  // Loading is intentionally not gated: if the font ever fails, the app keeps
  // running with the system font instead of showing a dead splash screen.
  useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
    BeVietnamPro_800ExtraBold,
  });

  return (
    <AuthProvider>
      <AccountShell />
    </AuthProvider>
  );
}
