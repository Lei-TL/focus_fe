import { useState, type ReactNode } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

type Props = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Defaults to a subtle 0.98 press. */
  scaleTo?: number;
};

/**
 * Layout properties that decide where the control sits and how much room it
 * takes. They are repeated on the outer Pressable so its hit box matches the
 * visible surface; without them an absolutely positioned child would leave the
 * Pressable itself 0×0 (the FAB bug on iOS/Android and for web automation).
 */
const OUTER_LAYOUT_KEYS = [
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginHorizontal',
  'marginVertical',
  'alignSelf',
  'zIndex',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
] as const;

/**
 * Offsets and margins live on the outer Pressable only; repeating them on the
 * animated child would double the offset or the spacing.
 */
const INNER_EXCLUDED_KEYS = new Set<string>([
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginHorizontal',
  'marginVertical',
  'zIndex',
]);

function splitStyle(style: StyleProp<ViewStyle>) {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  for (const key of OUTER_LAYOUT_KEYS) {
    if (flat[key] !== undefined) {
      outer[key] = flat[key];
    }
  }
  const inner: Record<string, unknown> = { ...flat };
  for (const key of INNER_EXCLUDED_KEYS) {
    delete inner[key];
  }
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

/**
 * Shared pressable with the brief's 120–180ms press feedback. The visual style
 * stays on the animated child so the scale/opacity cover the whole surface,
 * while the outer Pressable carries the positioning and size so the hit area is
 * the same box the user sees.
 */
export function PressableScale({
  children,
  style,
  scaleTo = 0.98,
  disabled,
  onPressIn,
  onPressOut,
  accessibilityRole,
  ...rest
}: Props) {
  const [progress] = useState(() => new Animated.Value(0));
  const { outer, inner } = splitStyle(style);
  const opacity = inner.opacity ?? 1;

  function animate(toValue: number) {
    Animated.spring(progress, {
      toValue,
      tension: 260,
      friction: 22,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }

  return (
    <Pressable
      {...rest}
      accessibilityRole={accessibilityRole ?? 'button'}
      disabled={disabled}
      onPressIn={(event) => {
        animate(1);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        animate(0);
        onPressOut?.(event);
      }}
      style={outer}
    >
      <Animated.View
        style={[
          inner,
          {
            opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [opacity, opacity * 0.9] }),
            transform: [
              {
                scale: progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, scaleTo],
                }),
              },
            ],
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}
