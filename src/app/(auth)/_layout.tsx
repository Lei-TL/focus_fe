import { Stack } from 'expo-router';

import { useAppTheme } from '@/theme/theme-context';

export default function AuthLayout() {
  const { colors } = useAppTheme();
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Screen name="welcome" options={{ title: 'Focus' }} />
      <Stack.Screen name="register" options={{ title: 'Tạo tài khoản' }} />
      <Stack.Screen name="login" options={{ title: 'Đăng nhập' }} />
    </Stack>
  );
}
