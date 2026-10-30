import Ionicons from '@expo/vector-icons/Ionicons';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import type { IoniconName } from '@/components/ui/icons';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerSolid';

type Props = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IoniconName;
  loading?: boolean;
  loadingTestID?: string;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  /** Dùng cho hero tối: chữ và viền sáng trên nền xanh rừng. */
  onDark?: boolean;
};

const TONE: Record<
  ButtonVariant,
  { background: string; border: string; label: string; icon: string; spinner: string }
> = {
  primary: {
    background: colors.primary,
    border: colors.primary,
    label: colors.white,
    icon: colors.white,
    spinner: colors.white,
  },
  secondary: {
    background: colors.primarySoft,
    border: colors.primarySoft,
    label: colors.primaryDeep,
    icon: colors.primaryDeep,
    spinner: colors.primaryDeep,
  },
  ghost: {
    background: colors.transparent,
    border: colors.transparent,
    label: colors.primary,
    icon: colors.primary,
    spinner: colors.primary,
  },
  danger: {
    background: colors.transparent,
    border: colors.danger,
    label: colors.danger,
    icon: colors.danger,
    spinner: colors.danger,
  },
  dangerSolid: {
    background: colors.danger,
    border: colors.danger,
    label: colors.white,
    icon: colors.white,
    spinner: colors.white,
  },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  loadingTestID,
  disabled = false,
  testID,
  accessibilityLabel,
  style,
  onDark = false,
}: Props) {
  const tone = onDark
    ? {
        background: 'rgba(255, 253, 248, 0.12)',
        border: 'rgba(255, 253, 248, 0.5)',
        label: colors.white,
        icon: colors.white,
        spinner: colors.white,
      }
    : TONE[variant];
  const spinnerColor = tone.spinner;
  const isDisabled = disabled || loading;

  return (
    <PressableScale
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      testID={testID}
      style={[
        styles.button,
        {
          backgroundColor: tone.background,
          borderColor: tone.border,
        },
        isDisabled ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor} testID={loadingTestID} />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons color={tone.icon} name={icon} size={18} /> : null}
          <Text style={[styles.label, { color: tone.label }]}>{label}</Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  disabled: {
    opacity: 0.55,
  },
});
