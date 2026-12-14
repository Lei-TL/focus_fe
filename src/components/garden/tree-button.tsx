import { createElement, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { G } from 'react-native-svg';

// react-native-svg forwards `accessible` to the DOM on web; native still needs it.
export const nativeSvgContainerAccessibility: { accessible?: boolean } = Platform.OS === 'web' ? {} : { accessible: false };

// An SVG group is not a button on either platform. On web use a real group
// with keyboard handling; on native use react-native-svg's accessibility props.
export function TreeButton({ label, onPress, testID, children }: { label: string; onPress: () => void; testID?: string; children: ReactNode }) {
  if (Platform.OS === 'web') {
    return createElement('g', {
      role: 'button', 'aria-label': label, tabIndex: 0, 'data-testid': testID,
      onClick: onPress,
      onKeyDown: (event: { key: string; preventDefault: () => void }) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onPress(); }
      },
    }, children);
  }
  return <G accessible accessibilityRole="button" accessibilityLabel={label} onPress={onPress} testID={testID}>{children}</G>;
}
