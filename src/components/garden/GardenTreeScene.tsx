import { useId, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import type { MonthlyTreeGeometry, TreeSegment } from '@/domain/monthly-tree-engine';
import { groupNearbyLeaves, makeSkiaScene, skiaSegmentPath } from './skia-tree-scene';
import {
  clockHands, gardenViewBox, paintLeaf, paintWood, rootSegment, TREE_INK, type LeafPaint, type WoodPaint,
} from './garden-tree-scene-paint';
import { TreeButton, nativeSvgContainerAccessibility } from './tree-button';
import { useAppTheme } from '@/theme/theme-context';

const HEIGHT = 330;

type WoodLayer = { id: string; segment: TreeSegment & { control1?: { x: number; y: number }; control2?: { x: number; y: number } }; startWidth: number; endWidth: number; trunk: boolean; tone: string; paint: WoodPaint };

function Wood({ layer, trunkFill, clipPrefix }: { layer: WoodLayer; trunkFill: string; clipPrefix: string }) {
  const { paint } = layer;
  return <G pointerEvents="none">
    <Path d={paint.outlinePath} fill={TREE_INK.barkDark} />
    <Path d={paint.basePath} fill={layer.trunk ? `url(#${trunkFill})` : layer.tone} />
    <G clipPath={`url(#${clipPrefix}-wood-clip-${layer.id})`}>
      {!layer.trunk ? <Path d={paint.shadowPath} fill="none" stroke={TREE_INK.barkDark} strokeWidth={paint.shadowWidth} strokeLinecap="round"
        transform={`translate(${paint.shadowOffsetX} ${paint.shadowOffsetY})`} opacity={0.34} /> : null}
      {!layer.trunk ? <Path d={paint.highlightPath} fill="none" stroke={TREE_INK.barkLight} strokeWidth={paint.highlightWidth} strokeLinecap="round"
        transform={`translate(${paint.highlightOffsetX} ${paint.highlightOffsetY})`} opacity={0.76} /> : null}
      {layer.trunk ? <Path d={paint.highlightPath} fill="none" stroke={TREE_INK.barkWarm} strokeWidth={paint.highlightWidth * 0.26} strokeLinecap="round"
        transform={`translate(${paint.highlightOffsetX * 0.55} ${paint.highlightOffsetY * 0.55})`} opacity={0.34} /> : null}
      <Path d={paint.grainPath} fill="none" stroke={TREE_INK.barkGrain} strokeWidth={paint.grainWidth} strokeLinecap="round"
        transform={`translate(${paint.grainOffsetX} ${paint.grainOffsetY})`} opacity={0.26} />
      {layer.trunk ? <Path d={paint.grainPath} fill="none" stroke={TREE_INK.barkGrain} strokeWidth={paint.grainWidth} strokeLinecap="round"
        transform={`translate(${-paint.grainOffsetX * 1.8} ${-paint.grainOffsetY * 1.8})`} opacity={0.20} /> : null}
    </G>
  </G>;
}

function Leaf({ paint, label, testID, onPress, touchRadius, px, clipPrefix }: { paint: LeafPaint; label: string; testID: string; onPress: () => void; touchRadius: number; px: number; clipPrefix: string }) {
  return <TreeButton label={label} onPress={onPress} testID={testID}>
    <Circle testID={`garden-tree-leaf-target-${paint.id}`} cx={paint.x} cy={paint.y} r={touchRadius} fill="transparent" />
    <Path testID={`garden-tree-leaf-stem-${paint.id}`} d={paint.petiole} fill="none"
      stroke={paint.pending ? '#5C8FA8' : '#7A5138'} strokeWidth={Math.max(1.1, 1.2 * px)}
      strokeLinecap="round" pointerEvents="none" />
    <G opacity={paint.opacity} pointerEvents="none">
      <Path testID={`garden-tree-leaf-shape-${paint.id}`} d={paint.path} fill={paint.fill} stroke={paint.outline}
        strokeWidth={paint.outlineWidth} strokeDasharray={paint.dash} />
      <G clipPath={`url(#${clipPrefix}-leaf-clip-${paint.id})`}>
        <Path d={paint.shadePath} fill={paint.shadeColor} opacity={0.32} />
        <G transform={paint.veinTransform}>
          <Path d={paint.veinPath} fill="none" stroke={paint.veinColor} strokeWidth={paint.veinWidth} strokeLinecap="round" opacity={0.64} />
          <Path d={paint.highlightPath} fill="none" stroke="#EAF8FF" strokeWidth={paint.highlightWidth} strokeLinecap="round" opacity={0.58} />
        </G>
      </G>
      {paint.witheredMark ? <Path d={paint.witheredMark} fill="none" stroke="#583B2E" strokeWidth={paint.witheredWidth} strokeLinecap="round" /> : null}
    </G>
  </TreeButton>;
}

function grassTuft(x: number, y: number, direction: number): string {
  return `M ${x} ${y} Q ${x - 3 * direction} ${y - 10} ${x - 7 * direction} ${y - 17} `
    + `M ${x + 2 * direction} ${y} Q ${x + 1 * direction} ${y - 11} ${x + 4 * direction} ${y - 19} `
    + `M ${x + 4 * direction} ${y} Q ${x + 7 * direction} ${y - 7} ${x + 12 * direction} ${y - 12}`;
}

export type GardenTreeSceneProps = {
  geometry: MonthlyTreeGeometry;
  color: string;
  sessionTypes?: ReadonlyMap<string, string | null>;
  sessionQualities?: ReadonlyMap<string, number | null>;
  titles?: ReadonlyMap<string, string>;
  leafLabel: (sessionId: string) => string;
  onLeaf: (sessionId: string) => void;
  onGroup: (sessionIds: string[]) => void;
  onBranch: (workItemId: string) => void;
  onWaiting: (workItemId: string) => void;
  groupedLeaves?: boolean;
};

export default function GardenTreeScene({
  geometry, color, sessionTypes, sessionQualities, titles, leafLabel, onLeaf, onGroup, onBranch, onWaiting, groupedLeaves = false,
}: GardenTreeSceneProps) {
  const { isDark } = useAppTheme();
  const svgPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const skyId = `${svgPrefix}-sky`;
  const barkId = `${svgPrefix}-bark`;
  const soilId = `${svgPrefix}-soil`;
  const [layoutWidth, setLayoutWidth] = useState(0);
  const scene = useMemo(() => makeSkiaScene(geometry, sessionTypes, sessionQualities), [geometry, sessionTypes, sessionQualities]);
  const base = scene.trunkSpine;
  const width = layoutWidth > 0 ? layoutWidth : 320;
  const viewBox = useMemo(() => {
    const baseView = gardenViewBox(scene.bounds, base.y1);
    if (!scene.leaves.length || width <= 48) return baseView;
    // Reserve the full 24dp touch radius around the painted bounds.
    const scale = Math.min((width - 48) / baseView.width, (HEIGHT - 48) / baseView.height);
    const padding = 24 / scale;
    const x = baseView.x - padding; const y = baseView.y - padding;
    const frameWidth = baseView.width + 2 * padding; const frameHeight = baseView.height + 2 * padding;
    return { x, y, width: frameWidth, height: frameHeight, value: `${x} ${y} ${frameWidth} ${frameHeight}` };
  }, [scene.bounds, scene.leaves.length, base.y1, width]);
  const scale = Math.min(width / viewBox.width, HEIGHT / viewBox.height);
  const px = 1 / Math.max(scale, 0.0001);
  // Nearby targets open a group so overlapping 48dp areas stay usable.
  const touchRadius = Math.max(24 / Math.max(scale, 0.0001), 10);
  const groupRadius = touchRadius * 2;

  const growth: WoodLayer[] = useMemo(() => scene.growthScaffold.map((segment, index) => ({
    id: `growth-${index}`, segment, startWidth: segment.width * 1.04,
    endWidth: Math.max(2.4, segment.endWidth * 1.06), trunk: false, tone: TREE_INK.bark,
    paint: paintWood(segment, segment.width * 1.04, Math.max(2.4, segment.endWidth * 1.06), false, px),
  })), [scene.growthScaffold, px]);
  const branches: WoodLayer[] = useMemo(() => scene.branches.map((segment) => ({
    id: `branch-${segment.workItemId}`, segment, startWidth: segment.width * 1.12,
    endWidth: Math.max(2.8, segment.endWidth * 1.10), trunk: false, tone: TREE_INK.bark,
    paint: paintWood(segment, segment.width * 1.12, Math.max(2.8, segment.endWidth * 1.10), false, px),
  })), [scene.branches, px]);
  const trunk: WoodLayer = useMemo(() => ({
    id: 'trunk', segment: base, startWidth: base.width * 1.36, endWidth: Math.max(7, base.endWidth * 1.24),
    trunk: true, tone: TREE_INK.bark,
    paint: paintWood(base, base.width * 1.36, Math.max(7, base.endWidth * 1.24), true, px),
  }), [base, px]);
  const shoots: WoodLayer[] = useMemo(() => scene.shoots.map((segment, index) => ({
    id: `shoot-${index}`, segment, startWidth: segment.width, endWidth: Math.max(1.2, segment.endWidth),
    trunk: false, tone: '#7E563D', paint: paintWood(segment, segment.width, Math.max(1.2, segment.endWidth), false, px),
  })), [scene.shoots, px]);
  const roots = useMemo(() => [
    rootSegment(base.x1 - 10, base.y1 - 2, base.x1 - 120, base.y1 + 16, 14),
    rootSegment(base.x1 - 2, base.y1, base.x1 - 62, base.y1 + 22, 9),
    rootSegment(base.x1 + 10, base.y1 - 1, base.x1 + 98, base.y1 + 12, 12),
    rootSegment(base.x1 + 4, base.y1 + 2, base.x1 + 42, base.y1 + 24, 7),
    rootSegment(base.x1 - 4, base.y1 - 4, base.x1 - 26, base.y1 + 26, 6),
  ].map((segment, index) => ({
    id: `root-${index}`, segment, startWidth: segment.width, endWidth: 1.6, trunk: false, tone: '#7A4E34',
    paint: paintWood(segment, segment.width, 1.6, false, px),
  })), [base, px]);

  const leaves = useMemo(() => {
    const span = Math.max(1, scene.bounds.maxY - scene.bounds.minY);
    return scene.leaves.map((leaf) => paintLeaf(leaf, color, px, (leaf.center.y - scene.bounds.minY) / span));
  }, [scene.leaves, scene.bounds, color, px]);
  const leafGroups = useMemo(() => {
    if (!groupedLeaves) return [];
    const span = Math.max(1, scene.bounds.maxY - scene.bounds.minY);
    return groupNearbyLeaves(scene.leaves).map((members) => {
      const representative = members[Math.floor(members.length / 2)];
      const glyph = { ...representative, radius: representative.radius * Math.min(1.9, 1 + 0.2 * Math.sqrt(members.length)) };
      return { members, glyph: paintLeaf(glyph, color, px, (glyph.center.y - scene.bounds.minY) / span) };
    });
  }, [groupedLeaves, scene, color, px]);
  const nearbyById = useMemo(() => {
    const result = new Map<string, string[]>();
    for (const leaf of leaves) {
      result.set(leaf.id, leaves
        .filter((other) => Math.hypot(other.x - leaf.x, other.y - leaf.y) <= groupRadius)
        .map((other) => other.id));
    }
    return result;
  }, [leaves, groupRadius]);

  const markerRadius = Math.min(60, Math.max(6, 6 / Math.max(scale, 0.0001)));
  const workTitle = (id: string) => titles?.get(id) ?? 'công việc';

  return <View
    testID="garden-tree-scene"
    accessibilityLabel={`Cây tháng: ${scene.leaves.length} lá, ${scene.branches.length} nhánh`}
    onLayout={(event) => {
      const measured = event.nativeEvent.layout.width;
      if (measured > 0) setLayoutWidth((current) => Math.abs(current - measured) < 0.5 ? current : measured);
    }}
  >
    <Svg {...nativeSvgContainerAccessibility} width="100%" height={HEIGHT} viewBox={viewBox.value} preserveAspectRatio="xMidYMid meet" testID="garden-tree-svg">
      <Defs>
        <LinearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={isDark ? '#0F2440' : '#EFEAE0'} />
          <Stop offset="0.70" stopColor={isDark ? '#0D1E35' : '#F4F0E7'} />
          <Stop offset="1" stopColor={isDark ? '#0B192D' : '#F6F3EC'} />
        </LinearGradient>
        <LinearGradient id={barkId} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#5E3B28" />
          <Stop offset="0.16" stopColor="#7A4E34" />
          <Stop offset="0.36" stopColor="#B9825A" />
          <Stop offset="0.52" stopColor="#A06B48" />
          <Stop offset="0.74" stopColor="#8A5A3C" />
          <Stop offset="1" stopColor="#5E3B28" />
        </LinearGradient>
        {scene.canopies.map((canopy) => <RadialGradient key={canopy.id} id={`${svgPrefix}-canopy-${canopy.id}`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={isDark ? '#4A8AB8' : '#5B97B8'} stopOpacity={0.18} />
          <Stop offset="0.62" stopColor={isDark ? '#4A8AB8' : '#5B97B8'} stopOpacity={0.08} />
          <Stop offset="1" stopColor={isDark ? '#4A8AB8' : '#5B97B8'} stopOpacity={0} />
        </RadialGradient>)}
        <RadialGradient id={soilId} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={isDark ? '#1E3552' : '#C7B69F'} stopOpacity={0.42} />
          <Stop offset="0.68" stopColor={isDark ? '#1E3552' : '#C7B69F'} stopOpacity={0.18} />
          <Stop offset="1" stopColor={isDark ? '#1E3552' : '#C7B69F'} stopOpacity={0} />
        </RadialGradient>
        {[...growth, ...branches, trunk, ...roots, ...shoots].map((layer) => <ClipPath key={layer.id} id={`${svgPrefix}-wood-clip-${layer.id}`}>
          <Path d={layer.paint.basePath} />
        </ClipPath>)}
        {leaves.map((leaf) => <ClipPath key={leaf.id} id={`${svgPrefix}-leaf-clip-${leaf.id}`}>
          <Path d={leaf.path} />
        </ClipPath>)}
      </Defs>

      <Rect x={viewBox.x} y={viewBox.y} width={viewBox.width} height={viewBox.height} fill={`url(#${skyId})`} />
      {scene.canopies.map((canopy) => <Ellipse key={`glow-${canopy.id}`} cx={canopy.x + canopy.width / 2} cy={canopy.y + canopy.height / 2}
        rx={canopy.width * 0.62} ry={canopy.height * 0.68} fill={`url(#${svgPrefix}-canopy-${canopy.id})`} pointerEvents="none" />)}

      <Ellipse cx={base.x1 + 10} cy={base.y1 + 15} rx={base.width * 2.25} ry={15} fill={`url(#${soilId})`} pointerEvents="none" />
      <Ellipse cx={base.x1 + base.width * 0.95} cy={base.y1 + 16} rx={base.width * 1.35} ry={9} fill={TREE_INK.ground} opacity={0.18} pointerEvents="none" />

      <G pointerEvents="none" opacity={0.85}>
        {[base.x1 - 96, base.x1 - 72, base.x1 + 76, base.x1 + 99].map((x, index) => <Path key={`grass-${index}`}
          d={grassTuft(x, base.y1 + 7 + (index % 2) * 2, index % 2 === 0 ? 1 : -1)}
          fill="none" stroke={isDark ? '#4C7C88' : '#648C78'} strokeWidth={Math.max(1.2, 1.9 * px)} strokeLinecap="round" />)}
      </G>

      {scene.waitingGroups.map((group) => <Path key={`waiting-link-${group.id}`} d={skiaSegmentPath(group.support)} fill="none"
        stroke={TREE_INK.pending} strokeWidth={Math.max(1.6, 2.4 * px)} strokeDasharray={`${8.5 * px} ${6.5 * px}`}
        strokeLinecap="round" opacity={0.72} pointerEvents="none" />)}

      {growth.map((layer) => <Wood clipPrefix={svgPrefix} key={layer.id} layer={layer} trunkFill={barkId} />)}
      {branches.map((layer) => <Wood clipPrefix={svgPrefix} key={layer.id} layer={layer} trunkFill={barkId} />)}
      <Wood clipPrefix={svgPrefix} layer={trunk} trunkFill={barkId} />
      {roots.map((layer) => <Wood clipPrefix={svgPrefix} key={layer.id} layer={layer} trunkFill={barkId} />)}
      {shoots.map((layer) => <Wood clipPrefix={svgPrefix} key={layer.id} layer={layer} trunkFill={barkId} />)}

      {scene.branches.map((branch) => <TreeButton key={`hit-${branch.workItemId}`} label={`Nhánh ${workTitle(branch.workItemId)}`}
        onPress={() => onBranch(branch.workItemId)} testID={`garden-tree-branch-${branch.workItemId}`}>
        <Path d={skiaSegmentPath(branch)} fill="none" stroke="transparent" strokeWidth={Math.max(branch.width * 1.6, 24 / Math.max(scale, 0.0001))} strokeLinecap="round" />
      </TreeButton>)}

      {!groupedLeaves && leaves.map((leaf) => {
        const nearby = nearbyById.get(leaf.id) ?? [leaf.id];
        return <Leaf clipPrefix={svgPrefix} key={leaf.id} paint={leaf} label={leafLabel(leaf.id)} testID={`garden-tree-leaf-${leaf.id}`}
          touchRadius={touchRadius} px={px} onPress={() => nearby.length > 1 ? onGroup(nearby) : onLeaf(leaf.id)} />;
      })}

      {groupedLeaves && leafGroups.map(({ members, glyph }) => {
        const close = leafGroups.filter(other => Math.hypot(other.glyph.x - glyph.x, other.glyph.y - glyph.y) <= groupRadius);
        const ids = close.flatMap(group => group.members.map(leaf => leaf.id));
        if (members.length === 1) {
          const leaf = leaves.find(item => item.id === glyph.id)!;
          return <Leaf clipPrefix={svgPrefix} key={`leaf-group-${glyph.id}`} paint={leaf} label={leafLabel(leaf.id)} testID={`garden-tree-leaf-${leaf.id}`}
            touchRadius={touchRadius} px={px} onPress={() => close.length > 1 ? onGroup(ids) : onLeaf(leaf.id)} />;
        }
        const status = glyph.witheredMark ? 'đã hủy' : 'hợp lệ';
        const waiting = members[0].placement === 'pending' ? ', vùng chờ' : ', trên nhánh';
        const name = workTitle(members[0].workItemId);
        const label = close.length > 1 ? `Các cụm lá gần nhau, ${ids.length} phiên` : `Nhóm ${members.length} phiên ${status}, ${name}${waiting}`;
        return <TreeButton key={`leaf-group-${glyph.id}`} label={label} onPress={() => onGroup(ids)} testID={`garden-tree-leaf-group-${glyph.id}`}>
          <Circle testID={`garden-tree-group-target-${glyph.id}`} cx={glyph.x} cy={glyph.y} r={touchRadius} fill="transparent" />
          <Path d={glyph.path} fill={glyph.fill} stroke={glyph.outline} strokeWidth={glyph.outlineWidth} strokeDasharray={glyph.dash} />
          <SvgText x={glyph.x} y={glyph.y + 5 * px} textAnchor="middle" fill="#ffffff" fontSize={14 * px} fontWeight="bold">{members.length}</SvgText>
        </TreeButton>;
      })}

      {scene.waitingGroups.map((group) => <TreeButton key={`waiting-${group.id}`} label={`Vùng chờ ${workTitle(group.id)}`}
        onPress={() => onWaiting(group.id)} testID={`garden-tree-waiting-${group.id}`}>
        <Circle cx={group.marker.x} cy={group.marker.y} r={markerRadius} fill="#F4FBFE" opacity={0.96} />
        <Circle cx={group.marker.x} cy={group.marker.y} r={markerRadius} fill="none" stroke="#164F77" strokeWidth={Math.max(1.6, 2.1 * px)} />
        <Path d={clockHands(group.marker.x, group.marker.y, markerRadius)} fill="none" stroke="#164F77" strokeWidth={Math.max(1.6, 2.1 * px)} strokeLinecap="round" />
      </TreeButton>)}
    </Svg>
  </View>;
}
