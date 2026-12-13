import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { IoniconName } from '@/components/ui/icons';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, radius, spacing, text } from '@/theme/tokens';

type Props = {
  value: string;
  label: string;
  icon?: IoniconName;
  tone?: 'surface' | 'primarySoft' | 'accentSoft' | 'dark';
  style?: StyleProp<ViewStyle>;
};

export function StatTile({ value, label, icon, tone = 'surface', style }: Props) {
  const { colors } = useAppTheme();
  const palette = {
    surface: { background: colors.surfaceMuted, value: colors.text, label: colors.muted, icon: colors.primary },
    primarySoft: { background: colors.primarySoft, value: colors.primaryDeep, label: colors.primary, icon: colors.primary },
    accentSoft: {
      background: colors.accentSoft,
      value: colors.accentText,
      label: colors.accentText,
      icon: colors.accentText,
    },
    dark: { background: 'rgba(255, 253, 248, 0.12)', value: colors.white, label: colors.onDarkMuted, icon: colors.onDark },
  }[tone];
  return (
    <View style={[styles.tile, { backgroundColor: palette.background }, style]}>
      {icon ? <Ionicons color={palette.icon} name={icon} size={16} /> : null}
      <Text numberOfLines={1} style={[styles.value, { color: palette.value }]}>
        {value}
      </Text>
      <Text numberOfLines={2} style={[styles.label, { color: palette.label }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    gap: 2,
  },
  value: {
    ...text.number,
    fontFamily: fonts.extrabold,
    fontSize: 22,
    lineHeight: 28,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
  },
});
