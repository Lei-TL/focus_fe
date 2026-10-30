import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import type { IoniconName } from '@/components/ui/icons';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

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
  return (
    <PressableScale
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      scaleTo={0.96}
      testID={testID}
      style={[
        styles.chip,
        selected ? styles.selected : styles.unselected,
        disabled ? styles.disabled : null,
      ]}
    >
      {icon ? (
        <Ionicons
          color={selected ? colors.white : colors.primary}
          name={icon}
          size={14}
        />
      ) : null}
      <Text style={[styles.label, selected ? styles.selectedLabel : styles.unselectedLabel]}>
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
  selected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  unselected: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  disabled: {
    opacity: 0.55,
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  selectedLabel: {
    color: colors.white,
  },
  unselectedLabel: {
    color: colors.text,
  },
});
