import {
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
  BeVietnamPro_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/be-vietnam-pro';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from '@/context/auth-context';
import { SessionProvider } from '@/context/session-context';
import { colors } from '@/theme/tokens';

function RootNavigator() {
  const { status } = useAuth();
  const signedIn = status === 'signedIn';
  const showAuth = status === 'signedOut' || status === 'retryableError';

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="index" />
      <Stack.Protected guard={showAuth}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="session/[id]" />
      </Stack.Protected>
    </Stack>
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
    <SafeAreaProvider>
      <AuthProvider>
        <SessionProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </SessionProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
