import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { colors, fonts, radius, shadows, spacing, text } from '@/theme/tokens';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  /** Locks the dialog (both actions) while the confirmed action is running. */
  loading?: boolean;
  /** Message from the failed action; shown inside the dialog to keep context. */
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  testIDPrefix: string;
};

/**
 * Cross-platform confirmation dialog. `Alert.alert` is a no-op on web, so the
 * destructive actions use this Modal instead. Tapping the backdrop cancels;
 * nothing closes while `loading` is true.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  error,
  onConfirm,
  onCancel,
  testIDPrefix,
}: Props) {
  const close = () => {
    if (!loading) {
      onCancel();
    }
  };

  return (
    <Modal animationType="fade" onRequestClose={close} transparent visible={visible}>
      <View style={styles.backdrop}>
        <Pressable
          accessibilityElementsHidden
          focusable={false}
          importantForAccessibility="no-hide-descendants"
          onPress={close}
          style={styles.backdropPress}
          testID={`${testIDPrefix}-backdrop`}
        />
        <View
          accessibilityRole="alert"
          accessibilityViewIsModal
          style={styles.dialog}
          testID={`${testIDPrefix}-dialog`}
        >
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          {error ? (
            <View
              accessibilityLiveRegion="polite"
              style={styles.errorBox}
            >
              <Text style={styles.error} testID={`${testIDPrefix}-error`}>
                {error}
              </Text>
            </View>
          ) : null}
          <View style={styles.actions}>
            <Button
              disabled={loading}
              label={cancelLabel}
              onPress={onCancel}
              style={styles.action}
              testID={`${testIDPrefix}-cancel`}
              variant="secondary"
            />
            <Button
              disabled={loading}
              label={confirmLabel}
              loading={loading}
              loadingTestID={`${testIDPrefix}-confirm-loading`}
              onPress={onConfirm}
              style={styles.action}
              testID={`${testIDPrefix}-confirm`}
              variant={destructive ? 'dangerSolid' : 'primary'}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.overlay,
  },
  backdropPress: {
    ...StyleSheet.absoluteFill,
  },
  dialog: {
    width: '100%',
    maxWidth: 380,
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    ...shadows.floating,
  },
  title: {
    ...text.h2,
    fontSize: 20,
    lineHeight: 26,
  },
  message: {
    ...text.body,
    color: colors.muted,
  },
  errorBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  error: {
    color: colors.danger,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.xxs,
  },
  action: {
    flex: 1,
  },
});
