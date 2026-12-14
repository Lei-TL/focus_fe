import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useFocusEffect } from 'expo-router';
import { AccessibilityInfo, Animated, AppState, Easing } from 'react-native';

export interface TreeWindProps {
  width: number;
  height: number;
  rootY: number;
  crownHeight: number;
  children: ReactNode;
}

export default function TreeWind({ children, width, height, rootY, crownHeight }: TreeWindProps) {
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [reduced, setReduced] = useState(true);
  const [value] = useState(() => new Animated.Value(0));
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => {
    let mounted = true; let revision = 0;
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', next => { revision += 1; setReduced(next); });
    const state = AppState.addEventListener('change', next => setActive(next === 'active'));
    void Promise.resolve().then(() => AccessibilityInfo.isReduceMotionEnabled()).then(next => { if (mounted && revision === 0) setReduced(next); }).catch(() => { if (mounted && revision === 0) setReduced(true); });
    return () => { mounted = false; preference.remove(); state.remove(); };
  }, []);
  const moving = focused && active && !reduced && crownHeight > 0;
  useEffect(() => {
    if (!moving) { value.stopAnimation(); value.setValue(0); return; }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(value, { toValue: 1, duration: 2500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(value, { toValue: -1, duration: 5000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(value, { toValue: 0, duration: 2500, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    animation.start();
    return () => { animation.stop(); value.setValue(0); };
  }, [moving, value]);
  const angle = Math.min(1, crownHeight / 230) * 1.2;
  const rotate = value.interpolate({ inputRange: [-1, 1], outputRange: [`-${angle}deg`, `${angle}deg`] });
  return <Animated.View testID={moving ? 'native-tree-wind-moving' : 'native-tree-wind'} style={{ width, height, transform: [{ translateY: rootY - height / 2 }, { rotate }, { translateY: height / 2 - rootY }] }}>{children}</Animated.View>;
}
