import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, spacing } from '@/theme/tokens';

type Props = {
  label?: string;
};

/** Honest marker for screens that still render sample data. */
export function SampleBadge({ label = 'Dữ liệu minh hoạ' }: Props) {
  return (
    <View accessibilityLabel={label} style={styles.badge}>
      <Ionicons color={colors.accentText} name="flask-outline" size={12} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    minHeight: 26,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
  },
  label: {
    color: colors.accentText,
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 16,
  },
});
