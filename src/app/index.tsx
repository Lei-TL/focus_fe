import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/context/auth-context';
import { colors, fonts, radius, spacing, text } from '@/theme/tokens';

export default function BootstrapScreen() {
  const { status, retryLogout } = useAuth();

  useEffect(() => {
    if (status === 'signedIn') {
      router.replace('/(tabs)/tasks');
    } else if (status === 'signedOut' || status === 'retryableError') {
      router.replace('/(auth)/login');
    }
  }, [status]);

  if (status === 'logoutError') {
    return (
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
        <Card padding="xl" style={styles.card}>
          <View style={styles.mark}>
            <Ionicons color={colors.primaryDeep} name="leaf" size={26} />
          </View>
          <Text style={styles.title}>Đăng xuất chưa hoàn tất</Text>
          <Text style={styles.body}>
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
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
      <View style={styles.loading}>
        <View style={styles.mark}>
          <Ionicons color={colors.primaryDeep} name="leaf" size={26} />
        </View>
        <Text style={styles.brand}>Focus</Text>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.body}>Đang mở khu vườn của bạn…</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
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
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  brand: {
    color: colors.primaryDeep,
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
