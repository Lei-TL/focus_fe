import Ionicons from '@expo/vector-icons/Ionicons';
import type { PropsWithChildren, ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/ui/PressableScale';
import { colors, layout, radius, shadows, spacing, text } from '@/theme/tokens';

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

/** Decorative organic blobs shared by scroll screens and the task list. */
export function ScreenBackground() {
  return (
    <View pointerEvents="none" style={styles.backdrop}>
      <View style={styles.blobTop} />
      <View style={styles.blobLeft} />
      <View style={styles.blobBottom} />
      <View style={styles.blobDot} />
    </View>
  );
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
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <ScreenBackground />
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
                style={styles.backButton}
                testID={backTestID}
              >
                <Ionicons color={colors.primaryDeep} name="chevron-back" size={22} />
              </PressableScale>
            ) : null}
            <View style={styles.headerCopy}>
              {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
              <Text style={styles.title}>{title}</Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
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
    backgroundColor: colors.background,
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
  eyebrow: {
    ...text.caption,
    color: colors.primary,
  },
  title: {
    ...text.h1,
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
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  blobTop: {
    position: 'absolute',
    top: -110,
    right: -96,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: colors.primarySoft,
    opacity: 0.6,
  },
  blobLeft: {
    position: 'absolute',
    top: 280,
    left: -120,
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: colors.accentSoft,
    opacity: 0.35,
  },
  blobBottom: {
    position: 'absolute',
    bottom: -140,
    right: -80,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: colors.skySoft,
    opacity: 0.75,
  },
  blobDot: {
    position: 'absolute',
    top: 156,
    right: 26,
    width: 10,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
});
