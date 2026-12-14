import { LinearGradient } from 'expo-linear-gradient';
import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, G, Image, LinearGradient as SvgLinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { nightAssets, nightLeafSprite } from '@/components/garden/night-assets';
import { useAppTheme } from '@/theme/theme-context';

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
        fill="#9A5125" stroke="#5E351F" strokeWidth={1.6}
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

function TemporarySeedling({ progress, isDark }: { progress: number; isDark: boolean }) {
  const value = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const scale = 0.48 + 0.52 * value;
  const stemId = `temp-stem-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const leafFill = isDark ? '#3E9AE8' : '#2B7FA3';
  const leafStroke = isDark ? '#8CEBFF' : '#1B5A76';
  const veinStroke = isDark ? '#DDF8FF' : '#EBF9FF';
  return (
    <G>
      <Defs>
        <SvgLinearGradient id={stemId} x1="0" y1="1" x2="0.4" y2="0">
          <Stop offset="0%" stopColor="#7C4321" />
          <Stop offset="65%" stopColor="#A65E30" />
          <Stop offset="100%" stopColor="#BE7B44" />
        </SvgLinearGradient>
      </Defs>
      <Ellipse cx={0} cy={3} rx={18} ry={4} fill="#1E0E08" opacity={0.38} />
      <Path
        d="M-7 3 C-21 -78 -8 -118 26 -172 L32 -168 C0 -106 -5 -86 7 3Z"
        fill={`url(#${stemId})`} stroke="#5E351F" strokeWidth={1.5}
      />
      <Path d="M-3 0 C-18 -84 0 -120 28 -168" stroke="#FFCC82" strokeWidth={2.2} strokeLinecap="round" opacity={0.75} fill="none" />
      <Path
        testID="temporary-leaf-fallback"
        d="M0 0 C-18 -64 36 -112 146 -132 C102 -54 88 20 0 0Z"
        transform={`translate(29 -170) scale(${scale})`}
        stroke={leafStroke}
        strokeWidth={4.2 / scale}
        strokeDasharray={[9 / scale, 8 / scale]}
        strokeLinecap="round"
        fill={leafFill}
        fillOpacity={0.14 + 0.44 * value}
      />
      <Path
        d="M6 -6 C42 -58 84 -92 126 -118"
        transform={`translate(29 -170) scale(${scale})`}
        stroke={veinStroke}
        strokeWidth={2.4 / scale}
        strokeLinecap="round"
        opacity={0.4 + 0.45 * value}
        fill="none"
      />
    </G>
  );
}

type Props = { emptyPot?: boolean; temporaryProgress?: number };

/** Fill a sized frame. The desk stays in view even in the short form headers. */
export function WelcomeScene({ emptyPot = false, temporaryProgress }: Props) {
  const { colors, isDark } = useAppTheme();
  const glowId = `night-pot-glow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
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
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#FFBE69" stopOpacity={0.18} />
            <Stop offset="65%" stopColor="#FFBE69" stopOpacity={0.05} />
            <Stop offset="100%" stopColor="#FFBE69" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <G transform={portrait ? 'translate(1024 0) scale(-1 1)' : undefined}>
          <Image href={isDark ? nightAssets.window : nightAssets.windowDay} width={1024} height={backdropHeight}
            y={height - backdropHeight} preserveAspectRatio="none" />
        </G>
        <G transform={`translate(${center} ${floor}) scale(${scale})`}>
          {emptyPot && isDark ? (
            <Ellipse cx={0} cy={-160} rx={240} ry={190} fill={`url(#${glowId})`} />
          ) : null}
          <Ellipse cx={-38} cy={2} rx={166} ry={24} fill="#170D19" opacity={0.38} />
          <Ellipse cy={-4} rx={106} ry={18} fill="#170D19" opacity={0.58} />
          <Image href={nightAssets.pot} x={-155} y={-284} width={310} height={310} />
          <G transform="translate(0 -233)">
            {active ? <TemporarySeedling progress={temporaryProgress} isDark={isDark} /> : !emptyPot ? <Seedling /> : null}
          </G>
        </G>
      </Svg>
      <LinearGradient
        colors={['transparent', colors.background]}
        locations={[0, 1]}
        pointerEvents="none"
        style={styles.fade}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', height: '100%', overflow: 'hidden' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '24%' },
});
