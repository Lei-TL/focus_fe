import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/theme/theme-context';
import { fonts, radius } from '@/theme/tokens';

type Props = {
  name: string;
  size?: number;
  tone?: 'surface' | 'soft';
};

export function initialsFor(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) {
    return 'F';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Avatar({ name, size = 56, tone = 'soft' }: Props) {
  const { colors } = useAppTheme();
  const palette =
    tone === 'surface'
      ? { background: colors.surface, color: colors.primaryDeep, border: 'rgba(255, 253, 248, 0.5)' }
      : { background: colors.primarySoft, color: colors.primaryDeep, border: colors.surface };

  return (
    <View
      accessibilityLabel={`Ảnh đại diện của ${name}`}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: radius.pill,
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
      ]}
    >
      <Text
        style={[
          styles.initials,
          { color: palette.color, fontSize: size * 0.34, lineHeight: size * 0.44 },
        ]}
      >
        {initialsFor(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: fonts.extrabold,
    letterSpacing: -0.4,
  },
});
