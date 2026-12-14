import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, radius, shadows, spacing, text } from '@/theme/tokens';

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
  const { colors } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const stackActions = width / fontScale < 360;
  const close = () => {
    if (!loading) {
      onCancel();
    }
  };

  return (
    <Modal animationType="fade" onRequestClose={close} transparent visible={visible}>
      <View style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <Pressable
          accessibilityElementsHidden
          focusable={false}
          importantForAccessibility="no-hide-descendants"
          onPress={close}
          style={styles.backdropPress}
          testID={`${testIDPrefix}-backdrop`}
        />
        <ScrollView
          contentContainerStyle={styles.body}
          accessibilityRole="alert"
          accessibilityViewIsModal
          style={[styles.dialog, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
          testID={`${testIDPrefix}-dialog`}
        >
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[text.body, { color: colors.muted }]}>{message}</Text>
          {error ? (
            <View
              accessibilityLiveRegion="polite"
              style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}
            >
              <Text style={[styles.error, { color: colors.danger }]} testID={`${testIDPrefix}-error`}>
                {error}
              </Text>
            </View>
          ) : null}
          <View style={[styles.actions, !stackActions && styles.actionRow]}>
            <Button
              disabled={loading}
              label={cancelLabel}
              onPress={onCancel}
              style={!stackActions && styles.action}
              testID={`${testIDPrefix}-cancel`}
              variant="secondary"
            />
            <Button
              disabled={loading}
              label={confirmLabel}
              loading={loading}
              loadingTestID={`${testIDPrefix}-confirm-loading`}
              onPress={onConfirm}
              style={!stackActions && styles.action}
              testID={`${testIDPrefix}-confirm`}
              variant={destructive ? 'dangerSolid' : 'primary'}
            />
          </View>
        </ScrollView>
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
  },
  backdropPress: {
    ...StyleSheet.absoluteFill,
  },
  dialog: {
    width: '100%',
    maxWidth: 360,
    flexGrow: 0,
    flexShrink: 1,
    borderWidth: 1,
    borderRadius: radius.lg,
    ...shadows.floating,
  },
  body: {
    gap: spacing.md,
    padding: spacing.xl,
  },
  title: {
    ...text.h2,
    fontFamily: fonts.semibold,
    fontSize: 19,
    lineHeight: 26,
  },
  errorBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    gap: spacing.xs,
    marginTop: spacing.xxs,
  },
  actionRow: {
    flexDirection: 'row',
  },
  action: {
    flex: 1,
  },
});
