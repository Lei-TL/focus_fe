import Ionicons from '@expo/vector-icons/Ionicons';
import type { PropsWithChildren } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts, layout, radius, spacing, text } from '@/theme/tokens';

type Props = PropsWithChildren<{
  eyebrow: string;
  title: string;
  subtitle: string;
}>;

export function AuthScaffold({ eyebrow, title, subtitle, children }: Props) {
  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.safeArea}>
      <View pointerEvents="none" style={styles.backdrop}>
        <View style={styles.blobTop} />
        <View style={styles.blobBottom} />
        <View style={styles.leaf} />
        <View style={styles.dot} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboard}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.content}>
            <View style={styles.brandRow}>
              <View style={styles.brandMark}>
                <Ionicons color={colors.primaryDeep} name="leaf" size={20} />
              </View>
              <Text style={styles.brand}>Focus</Text>
              <View style={styles.brandRule} />
            </View>

            <View style={styles.heading}>
              <Text style={styles.eyebrow}>{eyebrow}</Text>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>

            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboard: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.xxl,
  },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: spacing.xl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  brand: {
    color: colors.primaryDeep,
    fontFamily: fonts.extrabold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  brandRule: {
    flex: 1,
    height: 1,
    marginLeft: spacing.xs,
    backgroundColor: colors.border,
  },
  heading: {
    gap: spacing.xs,
  },
  eyebrow: {
    ...text.caption,
    color: colors.primary,
  },
  title: {
    ...text.display,
    color: colors.primaryDeep,
  },
  subtitle: {
    ...text.bodyMedium,
    color: colors.muted,
    maxWidth: 380,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  blobTop: {
    position: 'absolute',
    top: -100,
    right: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: colors.primarySoft,
    opacity: 0.65,
  },
  blobBottom: {
    position: 'absolute',
    bottom: -130,
    left: -100,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: colors.accentSoft,
    opacity: 0.5,
  },
  leaf: {
    position: 'absolute',
    top: 120,
    right: 28,
    width: 44,
    height: 22,
    borderTopLeftRadius: 22,
    borderBottomRightRadius: 22,
    backgroundColor: colors.moss,
    opacity: 0.18,
    transform: [{ rotate: '-28deg' }],
  },
  dot: {
    position: 'absolute',
    top: 98,
    right: 84,
    width: 9,
    height: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    opacity: 0.35,
  },
});
