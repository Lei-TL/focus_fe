import Ionicons from '@expo/vector-icons/Ionicons';
import type { PropsWithChildren } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/ui/PressableScale';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, layout, radius, shadows, spacing, text } from '@/theme/tokens';

type Props = PropsWithChildren<{
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Placed on the sheet surface, so `within(...)` can scope queries to it. */
  testID: string;
  closeTestID: string;
  closeLabel?: string;
}>;

/**
 * Shared bottom sheet for pickers and setup forms. The backdrop and the
 * Android back button behave like the close control; the sheet pads itself for
 * the bottom safe area and keeps the content reachable on short screens.
 */
export function BottomSheet({
  visible,
  title,
  onClose,
  testID,
  closeTestID,
  closeLabel = 'Đóng',
  children,
}: Props) {
  const { colors } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 300;
  const heading = (
    <Text accessibilityRole="header" style={[text.h2, { color: colors.text }]}>
      {title}
    </Text>
  );

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
      >
        <Pressable
          accessibilityElementsHidden
          focusable={false}
          importantForAccessibility="no-hide-descendants"
          onPress={onClose}
          style={styles.backdropPress}
          testID={`${testID}-backdrop`}
        />
        <SafeAreaView
          accessibilityViewIsModal
          edges={['bottom']}
          style={[styles.panel, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
          testID={testID}
        >
          <View pointerEvents="none" style={[styles.grabber, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            {!compact ? <View style={styles.heading}>{heading}</View> : null}
            <PressableScale
              accessibilityLabel={closeLabel}
              onPress={onClose}
              scaleTo={0.94}
              style={styles.close}
              testID={closeTestID}
            >
              <Text style={[styles.closeLabel, { color: colors.primary }]}>{closeLabel}</Text>
              <Ionicons color={colors.primary} name="close" size={16} />
            </PressableScale>
          </View>
          <ScrollView
            bounces={false}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.scroll}
          >
            {compact ? heading : null}
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdropPress: {
    ...StyleSheet.absoluteFill,
  },
  panel: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    maxHeight: '88%',
    alignSelf: 'center',
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    ...shadows.floating,
  },
  grabber: {
    alignSelf: 'center',
    width: 34,
    height: 3.5,
    opacity: 0.5,
    marginBottom: spacing.xs,
    borderRadius: radius.pill,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xs,
  },
  heading: {
    flex: 1,
  },
  close: {
    minWidth: 44,
    minHeight: 44,
    paddingLeft: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  closeLabel: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  scroll: {
    minHeight: 0,
    flexShrink: 1,
  },
  body: {
    gap: spacing.md,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
});
