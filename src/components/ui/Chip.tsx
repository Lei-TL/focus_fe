import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import type { IoniconName } from '@/components/ui/icons';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, radius, spacing } from '@/theme/tokens';

type Props = {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
  icon?: IoniconName;
};

export function Chip({
  label,
  selected = false,
  disabled = false,
  onPress,
  testID,
  icon,
}: Props) {
  const { colors } = useAppTheme();
  return (
    <PressableScale
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      scaleTo={0.96}
      testID={testID}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
        disabled ? styles.disabled : null,
      ]}
    >
      {icon ? (
        <Ionicons
          color={selected ? colors.primaryDeep : colors.muted}
          name={icon}
          size={14}
        />
      ) : null}
      <Text style={[styles.label, { color: selected ? colors.primaryDeep : colors.text }]}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  disabled: {
    opacity: 0.55,
  },
  label: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
});
