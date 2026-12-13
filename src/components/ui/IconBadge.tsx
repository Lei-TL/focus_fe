import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { IoniconName } from '@/components/ui/icons';
import { useAppTheme } from '@/theme/theme-context';
import { radius } from '@/theme/tokens';

export type IconBadgeTone =
  | 'primary'
  | 'primarySoft'
  | 'accent'
  | 'accentSoft'
  | 'moss'
  | 'sky'
  | 'surface'
  | 'muted'
  | 'light';

type Props = {
  name: IoniconName;
  tone?: IconBadgeTone;
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
};

export function IconBadge({
  name,
  tone = 'primarySoft',
  size = 42,
  iconSize = 20,
  style,
}: Props) {
  const { colors } = useAppTheme();
  const palette = {
    primary: { background: colors.action, color: colors.white },
    primarySoft: { background: colors.primarySoft, color: colors.primaryDeep },
    accent: { background: colors.accentSoft, color: colors.accentText },
    accentSoft: { background: colors.accentSoft, color: colors.accentText },
    moss: { background: colors.accentSoft, color: colors.accentText },
    sky: { background: colors.skySoft, color: colors.primaryDeep },
    surface: { background: colors.surface, color: colors.primary },
    muted: { background: colors.surfaceMuted, color: colors.muted },
    light: { background: 'rgba(255, 253, 248, 0.18)', color: colors.white },
  }[tone];
  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: radius.sm + (size >= 48 ? 2 : 0),
          backgroundColor: palette.background,
        },
        style,
      ]}
    >
      <Ionicons color={palette.color} name={name} size={iconSize} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
