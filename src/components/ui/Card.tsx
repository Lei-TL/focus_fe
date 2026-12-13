import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useAppTheme } from '@/theme/theme-context';
import { radius, shadows, spacing } from '@/theme/tokens';

export type CardTone = 'surface' | 'primary' | 'primarySoft' | 'accentSoft' | 'sky' | 'muted';

type Props = PropsWithChildren<{
  tone?: CardTone;
  padding?: keyof typeof spacing | 0;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>;

export function Card({
  children,
  tone = 'surface',
  padding = 'lg',
  radius: cardRadius = radius.xl,
  style,
  testID,
}: Props) {
  const { colors } = useAppTheme();
  const backgroundColor = {
    surface: colors.surface,
    primary: colors.hero,
    primarySoft: colors.primarySoft,
    accentSoft: colors.accentSoft,
    sky: colors.skySoft,
    muted: colors.surfaceMuted,
  }[tone];
  return (
    <View
      testID={testID}
      style={[
        styles.base,
        {
          backgroundColor,
          borderColor: tone === 'surface' ? colors.border : backgroundColor,
          padding: padding === 0 ? 0 : spacing[padding],
          borderRadius: cardRadius,
        },
        tone !== 'primary' ? shadows.card : shadows.floating,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
  },
});
