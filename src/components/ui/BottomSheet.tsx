import Ionicons from '@expo/vector-icons/Ionicons';
import type { PropsWithChildren } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableScale } from '@/components/ui/PressableScale';
import { colors, fonts, layout, radius, shadows, spacing, text } from '@/theme/tokens';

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
  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.backdrop}>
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
          style={styles.panel}
          testID={testID}
        >
          <View pointerEvents="none" style={styles.grabber} />
          <View style={styles.header}>
            <Text numberOfLines={2} style={styles.title}>
              {title}
            </Text>
            <PressableScale
              accessibilityLabel={closeLabel}
              onPress={onClose}
              scaleTo={0.94}
              style={styles.close}
              testID={closeTestID}
            >
              <Text style={styles.closeLabel}>{closeLabel}</Text>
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
            {children}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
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
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.surface,
    ...shadows.floating,
  },
  grabber: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    marginBottom: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xs,
  },
  title: {
    ...text.h2,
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
    color: colors.primary,
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
  },
  scroll: {
    flexShrink: 1,
  },
  body: {
    gap: spacing.md,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
});
