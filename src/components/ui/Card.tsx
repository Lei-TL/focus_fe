import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, shadows, spacing } from '@/theme/tokens';

export type CardTone = 'surface' | 'primary' | 'primarySoft' | 'accentSoft' | 'sky' | 'muted';

type Props = PropsWithChildren<{
  tone?: CardTone;
  padding?: keyof typeof spacing | 0;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>;

const TONES: Record<CardTone, ViewStyle> = {
  surface: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  primary: {
    backgroundColor: colors.primaryDeep,
    borderColor: colors.primaryDeep,
  },
  primarySoft: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primarySoft,
  },
  accentSoft: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentSoft,
  },
  sky: {
    backgroundColor: colors.skySoft,
    borderColor: colors.skySoft,
  },
  muted: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.surfaceMuted,
  },
};

export function Card({
  children,
  tone = 'surface',
  padding = 'lg',
  radius: cardRadius = radius.xl,
  style,
  testID,
}: Props) {
  return (
    <View
      testID={testID}
      style={[
        styles.base,
        TONES[tone],
        {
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
