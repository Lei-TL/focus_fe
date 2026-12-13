import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useAppTheme } from '@/theme/theme-context';

export type ProgressTone = 'primary' | 'moss' | 'accent' | 'light' | 'danger';

type Props = {
  size?: number;
  stroke?: number;
  /** 0..1, values outside the range are clamped. */
  progress: number;
  tone?: ProgressTone;
  trackColor?: string;
  children?: ReactNode;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function ProgressRing({
  size = 80,
  stroke = 8,
  progress,
  tone = 'primary',
  trackColor,
  children,
  accessibilityLabel,
  style,
}: Props) {
  const { colors } = useAppTheme();
  const clamped = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const radiusValue = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radiusValue;
  const center = size / 2;

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.container, { width: size, height: size }, style]}
    >
      <Svg height={size} style={StyleSheet.absoluteFill} width={size}>
        <Circle
          cx={center}
          cy={center}
          fill="none"
          r={radiusValue}
          stroke={trackColor ?? colors.surfaceMuted}
          strokeWidth={stroke}
        />
        {clamped > 0 ? (
          <Circle
            cx={center}
            cy={center}
            fill="none"
            r={radiusValue}
            stroke={tone === 'light' ? colors.onDark : colors[tone]}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - clamped)}
            strokeLinecap="round"
            strokeWidth={stroke}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
