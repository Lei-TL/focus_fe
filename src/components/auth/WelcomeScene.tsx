import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, G, Image, Path, Rect } from 'react-native-svg';

import { nightAssets, nightLeafSprite } from '@/components/garden/night-assets';

const leaf = nightLeafSprite(null, null, 0);

// A decorative seedling, independent of the signed-in monthly tree and its data.
function Seedling() {
  const clipId = `seedling-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <G>
      <Defs>
        <ClipPath id={clipId}>
          <Rect x={leaf.x} y={leaf.y} width={leaf.width} height={leaf.height} />
        </ClipPath>
      </Defs>
      <Path
        d="M-8 4 Q5 -80 -33 -129 L-28 -134 Q-6 -114 0 -90 Q7 -118 29 -151 L34 -147 Q0 -106 7 4Z"
        fill="#9A5125" stroke="#4D2614" strokeWidth={3}
      />
      <Path d="M-4 1 Q4 -82 -31 -132 M-1 -78 Q10 -120 31 -149" stroke="#FFBE69" strokeWidth={3} fill="none" />
      {['translate(-30 -131) rotate(8) scale(-0.33 0.29)', 'translate(31 -148) rotate(-15) scale(0.3 0.27)'].map((transform) => (
        <G key={transform} transform={transform}>
          <G transform={`translate(${-leaf.baseX} ${-leaf.baseY})`} clipPath={`url(#${clipId})`}>
            <Image href={nightAssets.leaves} width={1254} height={1254} />
          </G>
        </G>
      ))}
    </G>
  );
}

function TemporarySeedling({ progress }: { progress: number }) {
  const value = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const scale = 0.48 + 0.52 * value;
  return (
    <G>
      <Path
        d="M-8 3 C-23 -80 -9 -117 26 -172 L32 -168 C0 -106 -5 -86 8 3Z"
        fill="#9A5125" stroke="#4D2614" strokeWidth={3}
      />
      <Path d="M-4 1 C-20 -86 0 -121 28 -169" stroke="#FFBE69" strokeWidth={3} fill="none" />
      <Path
        testID="temporary-leaf-fallback"
        d="M0 0 C-30 -72 25 -108 155 -141 C99 -84 135 22 0 0Z"
        transform={`translate(29 -170) scale(${scale})`}
        stroke="#76F4FF"
        strokeWidth={6 / scale}
        strokeDasharray={[12 / scale, 12 / scale]}
        strokeLinecap="round"
        fill="#52CFFF"
        fillOpacity={0.08 + 0.18 * value}
      />
    </G>
  );
}

type Props = { emptyPot?: boolean; temporaryProgress?: number };

/** Fill a sized frame. The desk stays in view even in the short form headers. */
export function WelcomeScene({ emptyPot = false, temporaryProgress }: Props) {
  const [height, setHeight] = useState(1024);
  const active = temporaryProgress !== undefined;
  const portrait = height > 1024;
  const backdropHeight = portrait ? height : Math.min(1240, height * 2);
  const scale = Math.min(1, height / (active ? 740 : 650));
  const floor = height - backdropHeight * 0.1;
  const center = emptyPot || active ? 512 : portrait ? 560 : 628;

  return (
    <View
      accessible={!active}
      accessibilityRole={active ? undefined : 'image'}
      accessibilityLabel={active ? undefined : emptyPot ? 'Chậu đất trống bên cửa sổ' : 'Mầm cây bên cửa sổ'}
      pointerEvents="none"
      style={styles.frame}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width > 0 && layout.height > 0) setHeight(1024 * layout.height / layout.width);
      }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 1024 ${height}`} preserveAspectRatio="none">
        <G transform={portrait ? 'translate(1024 0) scale(-1 1)' : undefined}>
          <Image href={nightAssets.window} width={1024} height={backdropHeight}
            y={height - backdropHeight} preserveAspectRatio="none" />
        </G>
        <G transform={`translate(${center} ${floor}) scale(${scale})`}>
          <Ellipse cx={-38} cy={2} rx={166} ry={24} fill="#170D19" opacity={0.38} />
          <Ellipse cy={-4} rx={106} ry={18} fill="#170D19" opacity={0.58} />
          <Image href={nightAssets.pot} x={-155} y={-284} width={310} height={310} />
          <G transform="translate(0 -233)">
            {active ? <TemporarySeedling progress={temporaryProgress} /> : !emptyPot ? <Seedling /> : null}
          </G>
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', height: '100%', overflow: 'hidden' },
});
