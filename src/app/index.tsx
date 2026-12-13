import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/auth-context';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, radius, spacing, text } from '@/theme/tokens';

export default function BootstrapScreen() {
  const { status, retryLogout } = useAuth();
  const { colors } = useAppTheme();

  useEffect(() => {
    if (status === 'signedIn') {
      router.replace('/(tabs)/tasks');
    } else if (status === 'signedOut') {
      router.replace('/(auth)/welcome');
    } else if (status === 'retryableError') {
      router.replace('/(auth)/login');
    }
  }, [status]);

  if (status === 'logoutError') {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <Card padding="xl" style={styles.card}>
          <View style={[styles.mark, { backgroundColor: colors.primarySoft }]}>
            <Ionicons color={colors.primaryDeep} name="leaf" size={26} />
          </View>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Đăng xuất chưa hoàn tất</Text>
          <Text style={[styles.body, { color: colors.muted }]}>
            Không xóa được phiên đăng nhập trên thiết bị. Vui lòng thử lại.
          </Text>
          <Button
            icon="refresh-outline"
            label="Thử lại"
            onPress={() => void retryLogout()}
            testID="index-retry-logout"
          />
        </Card>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.loading}>
        <View style={[styles.mark, { backgroundColor: colors.primarySoft }]}>
          <Ionicons color={colors.primaryDeep} name="leaf" size={26} />
        </View>
        <Text style={[styles.brand, { color: colors.primaryDeep }]}>Focus</Text>
        <ActivityIndicator color={colors.primary} />
        <Text style={[styles.body, { color: colors.muted }]}>Đang mở khu vườn của bạn…</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: spacing.sm,
  },
  loading: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  mark: {
    width: 54,
    height: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  brand: {
    fontFamily: fonts.extrabold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
    marginBottom: spacing.xs,
  },
  title: {
    ...text.h2,
    textAlign: 'center',
  },
  body: {
    ...text.small,
    textAlign: 'center',
  },
});
