import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { WelcomeScene } from '@/components/auth/WelcomeScene';
import { Button } from '@/components/ui/Button';
import { useAppTheme } from '@/theme/theme-context';
import { layout, spacing, text } from '@/theme/tokens';

export default function WelcomeScreen() {
  const { colors } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const compact = height < 720;

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.page, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { maxHeight: Math.min(width, layout.maxContentWidth) * 1.5 }]}>
          <View style={StyleSheet.absoluteFill}>
            <WelcomeScene />
          </View>
          <SafeAreaView edges={['top']}>
            <View style={styles.brand}>
              <Svg width={40} height={36} viewBox="0 0 40 36">
                <Path fill={colors.white} d="M19 34v-6C19 16 2 27 1 4c12 2 17 8 19 20C22 12 27 6 39 4c-1 23-18 12-18 24v6Z" />
              </Svg>
              <Text style={[text.display, { color: colors.white }]}>Focus</Text>
            </View>
          </SafeAreaView>
        </View>
        <View style={[styles.actions, compact && styles.compact]}>
          <Text accessibilityRole="header" style={[width < 365 ? text.h1 : text.display, styles.center, { color: colors.text }]}>
            Gieo mầm tập trung
          </Text>
          <Text style={[text.body, styles.center, { color: colors.muted, marginBottom: compact ? spacing.xs : spacing.lg }]}>
            Trở lại đúng chỗ bạn dừng hôm qua.
          </Text>
          <Button label="Tạo tài khoản" onPress={() => router.push('/(auth)/register')} style={styles.primary} />
          <Button label="Đăng nhập" variant="ghost" onPress={() => router.push('/(auth)/login')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1, width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  hero: { minHeight: 230, flexGrow: 1 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  center: { textAlign: 'center' },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.xxxl,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.lg,
  },
  compact: { paddingTop: spacing.lg, paddingBottom: spacing.xs, gap: spacing.xs },
  primary: { minHeight: 54, borderRadius: 12 },
});
