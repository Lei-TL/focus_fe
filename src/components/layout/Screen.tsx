import Ionicons from '@expo/vector-icons/Ionicons';
import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/ui/PressableScale';
import { useAppTheme } from '@/theme/theme-context';
import { layout, radius, shadows, spacing, text } from '@/theme/tokens';

type Props = PropsWithChildren<{
  title: string;
  eyebrow?: string;
  subtitle?: string;
  onBack?: () => void;
  backTestID?: string;
  backAccessibilityLabel?: string;
  action?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
}>;

export function ScreenBackground() {
  const { colors } = useAppTheme();
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />;
}

export function Screen({
  title,
  eyebrow,
  subtitle,
  onBack,
  backTestID,
  backAccessibilityLabel = 'Quay lại',
  action,
  contentStyle,
  children,
}: Props) {
  const { colors } = useAppTheme();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.content, contentStyle]}>
          <View style={styles.header}>
            {onBack ? (
              <PressableScale
                accessibilityLabel={backAccessibilityLabel}
                onPress={onBack}
                scaleTo={0.94}
                style={[styles.backButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
                testID={backTestID}
              >
                <Ionicons color={colors.primaryDeep} name="chevron-back" size={22} />
              </PressableScale>
            ) : null}
            <View style={styles.headerCopy}>
              {eyebrow ? <Text style={[text.caption, { color: colors.primary }]}>{eyebrow}</Text> : null}
              <Text accessibilityRole="header" style={[text.h1, { color: colors.text }]}>{title}</Text>
              {subtitle ? <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text> : null}
            </View>
            {action ? <View style={styles.action}>{action}</View> : null}
          </View>
          {children}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: layout.screenGap,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingTop: spacing.xxs,
    paddingBottom: spacing.xxs,
  },
  headerCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  subtitle: {
    ...text.small,
    maxWidth: 420,
  },
  action: {
    paddingTop: spacing.xs,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
});
