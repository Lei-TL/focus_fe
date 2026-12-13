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
import { useAppTheme } from '@/theme/theme-context';
import { type AppColors, fonts, radius, spacing } from '@/theme/tokens';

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
  /** High-contrast outline for use on a dark hero. */
  onDark?: boolean;
};

function buttonTone(colors: AppColors, variant: ButtonVariant, onDark: boolean) {
  if (onDark) {
    return { background: 'rgba(255, 255, 255, 0.12)', border: 'rgba(255, 255, 255, 0.5)', ink: colors.white };
  }

  switch (variant) {
    case 'primary':
      return { background: colors.action, ink: colors.white };
    case 'secondary':
      return { background: colors.primarySoft, ink: colors.primaryDeep };
    case 'ghost':
      return { background: colors.transparent, ink: colors.primary };
    case 'danger':
      return { background: colors.transparent, border: colors.danger, ink: colors.danger };
    case 'dangerSolid':
      return { background: colors.dangerAction, ink: colors.white };
  }
}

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
  const { colors } = useAppTheme();
  const tone = buttonTone(colors, variant, onDark);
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
          borderColor: tone.border ?? tone.background,
        },
        disabled && !loading ? styles.disabled : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={tone.ink} testID={loadingTestID} />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons color={tone.ink} name={icon} size={18} /> : null}
          <Text style={[styles.label, { color: tone.ink }]}>{label}</Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 44,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  label: {
    flexShrink: 1,
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  disabled: {
    opacity: 0.55,
  },
});
