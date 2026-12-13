import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import type { IoniconName } from '@/components/ui/icons';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, radius, spacing } from '@/theme/tokens';

export type PillTone = 'primary' | 'accent' | 'danger' | 'muted' | 'light' | 'moss';

type Props = {
  label: string;
  tone?: PillTone;
  icon?: IoniconName;
  testID?: string;
};

export function Pill({ label, tone = 'primary', icon, testID }: Props) {
  const { colors } = useAppTheme();
  const palette = {
    primary: { background: colors.primarySoft, color: colors.primaryDeep },
    accent: { background: colors.accentSoft, color: colors.accentText },
    danger: { background: colors.dangerSoft, color: colors.danger },
    muted: { background: colors.surfaceMuted, color: colors.muted },
    moss: { background: colors.accentSoft, color: colors.accentText },
    light: { background: 'rgba(255, 253, 248, 0.16)', color: colors.white },
  }[tone];
  return (
    <View
      style={[styles.pill, { backgroundColor: palette.background }]}
      testID={testID}
    >
      {icon ? <Ionicons color={palette.color} name={icon} size={12} /> : null}
      <Text style={[styles.label, { color: palette.color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 24,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 16,
  },
});
