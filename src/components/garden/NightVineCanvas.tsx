import React, { useMemo, useState } from 'react';
import { ActivityIndicator, PixelRatio, Pressable, Text, View } from 'react-native';
import { Canvas, FilterMode, MipmapMode, ColorMatrix, DashPathEffect, Group, Image, LinearGradient, Oval, Path, Skia, vec, type SkImage } from '@shopify/react-native-skia';

import { nightAssets } from './night-assets';
import { layoutNightClusters } from './night-cluster-layout';
import type { GardenClusterOptions } from './NightSceneContext';
import { makeNightVine, nightViewport, petioleCurve, temporaryLeaf, type NightLeaf, type NightVine } from './night-vine-geometry';
import type { SkiaTreePreviewProps } from './SkiaTreePreview';
import TreeWind from './TreeWind';
import { useSafeSkiaImage } from './use-safe-skia-image';
import { vineHash, vinePoint, type VinePoint } from './vine-lsystem';
import { useAppTheme } from '@/theme/theme-context';

type Props = SkiaTreePreviewProps & GardenClusterOptions & {
  sceneMode?: 'focus' | 'garden';
  sceneHeight?: number;
  progress?: number;
  windEnabled?: boolean;
};

const textureSampling = () => ({ filter: FilterMode.Linear, mipmap: MipmapMode.None });

// Encoded images do not come with mip levels. Halve the atlas in successive
// passes once per screen density so fine veins survive at 40–80 px per blade.
// Keep the original atlas coordinates for all attachment points and clips.
function prepareLeafTexture(original: SkImage) {
  const target = 210 * PixelRatio.get();
  let current = original;
  try {
    while (current.width() / 2 >= target) {
      const size = Math.ceil(current.width() / 2);
      const surface = Skia.Surface.Make(size, size);
      if (!surface) break;
      try {
        surface.getCanvas().drawImageRectOptions(current,
          Skia.XYWHRect(0, 0, current.width(), current.height()), Skia.XYWHRect(0, 0, size, size),
          FilterMode.Linear, MipmapMode.None);
        const next = surface.makeImageSnapshot();
        if (current !== original) current.dispose();
        current = next;
      } finally {
        surface.dispose();
      }
    }
  } catch {
    // A device without a raster surface can still draw the original atlas.
  }
  return current;
}

const withered = [
  0.45, 0.85, 0.35, 0, 0.18, 0.3, 0.61, 0.19, 0, 0.08,
  0.17, 0.38, 0.08, 0, 0.03, 0, 0, 0, 1, 0,
];
const unscored = [
  0.25, 0.47, 0.14, 0, 0.13, 0.25, 0.51, 0.18, 0, 0.17,
  0.25, 0.55, 0.22, 0, 0.21, 0, 0, 0, 1, 0,
];

const dayPotMatrix = [
  0.88, 0.08, 0.04, 0, 0.02,
  0.04, 0.90, 0.06, 0, 0.02,
  0.02, 0.06, 0.92, 0, 0.03,
  0, 0, 0, 1, 0,
];

function leafFilter(color: string, isDark: boolean, heightRatio: number, leafId: string) {
  const validHex = /^#[a-f\d]{6}$/i.test(color);
  const baseGain = (i: number) => validHex ? 0.9 + 0.1 * parseInt(color.slice(i, i + 2), 16) / 255 : 1;
  const jitter = 0.94 + 0.12 * vineHash(leafId + ':tone');
  const sunLift = 0.92 + 0.18 * heightRatio;
  const rGain = baseGain(1) * jitter * (isDark ? 1 : 1.05);
  const gGain = baseGain(3) * jitter * sunLift * (isDark ? 1 : 1.04);
  const bGain = baseGain(5) * jitter * (isDark ? 1 : 0.86);
  const lift = isDark ? 0.02 * heightRatio : 0.04 + 0.04 * heightRatio;
  return [
    rGain, 0, 0, 0, lift * 0.4,
    0, gGain, 0, 0, lift * 0.8,
    0, 0, bGain, 0, lift,
    0, 0, 0, 1, 0,
  ];
}

function Blade({
  leaf,
  atlas,
  color,
  isDark,
  treeHeight,
}: {
  leaf: NightLeaf;
  atlas: SkImage;
  color: string;
  isDark: boolean;
  treeHeight: number;
}) {
  const { base, side, angle, length, width, sprite } = leaf;
  const heightRatio = Math.max(0, Math.min(1, -base.y / Math.max(1, treeHeight)));
  const colors = leaf.kind === 'withered'
    ? withered
    : leaf.quality === null
      ? unscored
      : leafFilter(color, isDark, heightRatio, leaf.id);
  // The atlas vein junction stays at local (0, 0), including reflected leaves.
  const clip = { x: sprite.x - sprite.baseX, y: sprite.y - sprite.baseY, width: sprite.width, height: sprite.height };
  return <Group opacity={leaf.opacity} transform={[
    { translateX: base.x }, { translateY: base.y }, { scaleX: side }, { rotate: angle },
    { scaleX: length / (sprite.tipX - sprite.baseX) }, { scaleY: width / sprite.height },
  ]}>
    <Group clip={clip}>
      <Image sampling={textureSampling()} image={atlas} x={-sprite.baseX} y={-sprite.baseY} width={1254} height={1254} fit="fill">
        {colors ? <ColorMatrix matrix={colors} /> : null}
      </Image>
    </Group>
    {leaf.kind === 'withered' ? <Path path="M 139 -41 l 75 75 M 214 -41 l -75 75" style="stroke" strokeCap="round" strokeWidth={16} color="#512E20" /> : null}
  </Group>;
}

const bambooShape = (height: number) => `M -6 4 L -5 ${-height} Q 0 ${-height - 3} 5 ${-height} L 6 4 Z`;

function Bamboo({ height }: { height: number }) {
  return <Group>
    <Path path={bambooShape(height)}>
      <LinearGradient start={vec(-5.5, 0)} end={vec(5.5, 0)}
        colors={['#FFF6C4', '#FFBF64', '#CF7431', '#884323', '#65372F', '#BC9178']}
        positions={[0, 0.13, 0.30, 0.61, 0.91, 1]} />
    </Path>
    <Oval x={-5} y={-height - 1.3} width={10} height={2.6} color="#FFDA92" />
    <Oval x={-3.9} y={-height - 0.9} width={8.4} height={1.7} color="#C88558" />
    {Array.from({ length: Math.floor(height / 68) }, (_, i) => (
      <Group key={i} transform={[{ translateY: 51 + i * 68 - height }]}>
        <Path path="M -5.7 0 Q 0 2.6 5.7 0" color="#723628" opacity={0.82} style="stroke" strokeWidth={1.7} />
        <Path path="M -5.7 -0.8 Q 0 1.8 5.7 -0.8" color="#FFC77C" style="stroke" strokeWidth={0.7} />
        <Path path="M -1 4 L -2.3 40 L -1.8 2 Z" color="#FFCF86" opacity={0.4} />
        <Path path="M 1 -7 L 1.8 -42 L 2.1 -17 Z" color="#552F28" opacity={0.45} />
      </Group>
    ))}
  </Group>;
}

function Pot({ image, width, isDark }: { image: SkImage; width: number; isDark: boolean }) {
  // Scale the visible 1010px rim, keeping the soil at (627,205) under the stake.
  return <Group transform={[{ scale: width / 1010 }]}>
    <Path path="M -285 923 L 222 850 L 1232 1062 L 931 1340 Z">
      <LinearGradient start={vec(10, 920)} end={vec(1100, 1170)} colors={['#170E24BE', '#0F142C00']} />
    </Path>
    <Oval x={-345} y={886} width={737} height={92} color="#170D22" opacity={0.34} />
    <Oval x={-316} y={892} width={654} height={72} color="#140712" opacity={0.56} />
    <Image sampling={textureSampling()} image={image} x={-627} y={-205} width={1254} height={1254} fit="fill">
      {!isDark ? <ColorMatrix matrix={dayPotMatrix} /> : null}
    </Image>
    <Oval x={-85} y={-10} width={144} height={21} color="#210F13" opacity={0.58} />
  </Group>;
}

const xy = ({ x, y }: VinePoint) => `${x} ${y}`;

// Sweep a tapered cross-section along the same cubics as the shoot anchors.
// Swelling at the nodes and a shifting ridge break up the otherwise even coil.
function stemBands(tree: NightVine) {
  const points = [tree.axis[0].start];
  for (const edge of tree.axis) {
    for (let i = 1; i <= 12; i++) points.push(vinePoint(edge, i / 12));
  }
  const last = points.length - 1;
  const rear: string[] = [];
  const sections = points.map((point, i) => {
    const before = points[Math.max(0, i - 1)], after = points[Math.min(last, i + 1)];
    const dx = after.x - before.x, dy = after.y - before.y;
    const t = i / last;
    const node = tree.stake ? tree.shoots.reduce((weight, shoot) =>
      Math.max(weight, 1 - Math.abs(shoot.start.y - point.y) / 5), 0) : 0;
    // Taper into a short growth bud on the same centreline. The very last
    // sample remains the anchor for the temporary leaf in the Focus view.
    const remaining = point.y - points[last].y;
    const taper = Math.min(1, 0.12 + remaining / 32);
    const bud = Math.sin(Math.PI * Math.min(1, remaining / 9)) * 0.115;
    const matureRadius = (0.5 - 0.29 * t ** 1.45 + node * 0.09) * taper + bud;
    const radius = tree.stemWidth * (tree.stake ? matureRadius : 0.5 - 0.31 * t);
    const scale = radius / Math.hypot(dx, dy);
    const twist = tree.stake ? 0.14 * Math.sin(point.y / 13) + 0.12 * Math.cos(point.y / 7) : 0;
    // A full retreat from the rightmost point to the leftmost point belongs
    // behind the fixed stake. This also covers shallow crossings in the wind.
    if (tree.stake && before.x > 0 && point.x <= 0) {
      let start = i - 1, end = i;
      while (start > 0 && points[start - 1].x > points[start].x) start--;
      while (end < last && points[end + 1].x < points[end].x) end++;
      rear.push(`M -7 ${points[start].y} H 7 V ${points[end].y} H -7 Z`);
    }
    return (offset: number, drift: number) => {
      const r = (offset + twist * drift) * scale;
      return xy({ x: point.x + dy * r, y: point.y - dx * r });
    };
  });
  const band = (from: number, to: number, drift = 0) => 'M ' + sections.map(at => at(from, drift)).join(' L ')
    + ' L ' + sections.map(at => at(to, drift)).reverse().join(' L ') + ' Z';
  return {
    rear: rear.join(' '), stem: band(1, -1), bark: band(0.86, -0.48),
    glint: tree.stake ? band(0.9, 0.64, 0.34) : band(0.78, 0.42),
    ridge: tree.stake ? band(0.59, 0.17, 1) : null,
    reflected: tree.stake ? band(-0.65, -0.86, 0.45) : null,
  };
}

function curvePath({ start, control, control2, end }: ReturnType<typeof petioleCurve>) {
  return `M ${xy(start)} C ${xy(control)} ${xy(control2)} ${xy(end)}`;
}

// Keep only the cubic up to the last petiole. Splitting with de Casteljau
// preserves every attachment on the retained part, even after reordering.
function shootPaths(tree: NightVine) {
  const ends = new Map<string, number>();
  for (const leaf of tree.leaves) ends.set(leaf.parentId, Math.max(leaf.t, ends.get(leaf.parentId) ?? 0));
  return tree.shoots.map(shoot => {
    const t = ends.get(shoot.id) ?? 1;
    const lerp = (a: VinePoint, b: VinePoint) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    const control = lerp(shoot.start, shoot.control);
    const control2 = lerp(control, lerp(shoot.control, shoot.control2));
    return curvePath({ start: shoot.start, control, control2, end: vinePoint(shoot, t) });
  });
}

function Growth({ leaf, isDark }: { leaf: NonNullable<ReturnType<typeof temporaryLeaf>>; isDark: boolean }) {
  const { start, base, length, tip } = leaf;
  const angle = Math.atan2(tip.y - base.y, tip.x - base.x);
  const shape = `M 0 0 C ${-0.05 * length} ${-0.44 * length} ${0.43 * length} ${-0.31 * length} ${length} 0 C ${0.53 * length} ${0.13 * length} ${0.29 * length} ${0.53 * length} 0 0 Z`;
  const vein = `M ${0.06 * length} 0 Q ${0.48 * length} ${-0.05 * length} ${0.86 * length} 0`;
  const petioleColor = isDark ? '#B4C98C' : '#6A8B5E';
  const fillColor = isDark ? '#43E9F9' : '#1E7399';
  const strokeColor = isDark ? '#76F4FF' : '#1A5E7D';
  const veinColor = isDark ? '#DDF8FF' : '#EBF9FF';
  return <Group>
    <Path path={curvePath(petioleCurve(start, base))} style="stroke" strokeWidth={1.4} color={petioleColor} />
    <Group transform={[{ translateX: base.x }, { translateY: base.y }, { rotate: angle }]}>
      <Path path={shape} color={fillColor} opacity={isDark ? 0.14 : 0.22} />
      <Path path={shape} color={strokeColor} style="stroke" strokeWidth={1.32} strokeCap="round">
        <DashPathEffect intervals={[2.1, 2.2]} />
      </Path>
      <Path path={vein} color={veinColor} style="stroke" strokeWidth={0.9} strokeCap="round" opacity={0.6} />
    </Group>
  </Group>;
}

function Foliage({ tree, bands, atlas, color, isDark }: {
  tree: NightVine; bands: ReturnType<typeof stemBands>; atlas: SkImage; color: string; isDark: boolean;
}) {
  const { stem, bark, ridge, glint, reflected } = bands;
  const shoots = useMemo(() => shootPaths(tree), [tree]);
  const tip = tree.axis.at(-1)!.end;
  return <Group>
    <Path path={stem} color="#321E24" />
    <Path path={bark} color="#8F5136">
      {tree.stake && <LinearGradient start={vec(0, tip.y)} end={vec(0, tip.y + 25)}
        colors={['#C1EEBD', '#719F82', '#72402F']} />}
    </Path>
    {ridge && <Path path={ridge} color="#A65D36" />}
    {reflected && <Path path={reflected} color="#7D829D" opacity={0.55} />}
    <Path path={glint} color="#F1AF65">
      {tree.stake && <LinearGradient start={vec(-16, 0)} end={vec(18, 0)}
        colors={['#FFCF7E', '#FFDA94', '#C37B4E', '#91604A']} />}
    </Path>
    {tree.shoots.map((shoot, index) => {
      const path = shoots[index];
      return <Group key={shoot.id}>
        {tree.stake && !shoot.pending && <Path path={path} style="stroke" strokeWidth={3.3} strokeCap="round" color="#492A24" />}
        <Path path={path} style="stroke" strokeWidth={1.7} strokeCap="round" color={shoot.pending ? '#9CD4ED' : '#BC8655'}>
          {shoot.pending ? <DashPathEffect intervals={[3.4, 3.1]} /> : null}
        </Path>
      </Group>;
    })}
    {tree.leaves.map(leaf => {
      const path = curvePath(petioleCurve(leaf.start, leaf.base));
      return <Group key={leaf.id}>
        <Path path={path} style="stroke" strokeWidth={1.7} strokeCap="round" color="#162F3E" />
        <Path path={path} style="stroke" strokeWidth={0.8} color={leaf.placement === 'pending' ? '#C4EBFF' : '#B4BC86'} />
      </Group>;
    })}
    {tree.leaves.map(leaf => <Blade key={leaf.id} atlas={atlas} color={color} isDark={isDark} leaf={leaf} treeHeight={tree.height} />)}
  </Group>;
}

function ClusterButtons({ clusters, onOpenSessions, workItemTitles }: GardenClusterOptions & {
  clusters: ReturnType<typeof layoutNightClusters>;
}) {
  return clusters.map(({ leaf, x, y, size, diameter }, index) => {
    const count = leaf.memberIds.length;
    const title = workItemTitles?.get(leaf.workItemId);
    const status = leaf.kind === 'withered' ? 'đã hủy' : 'hợp lệ';
    const place = leaf.placement === 'pending' ? 'vùng chờ' : 'trên nhánh';
    const borderColor = leaf.kind === 'withered' ? '#D5A667' : leaf.placement === 'pending' ? '#89BFDD' : '#88BFB1';
    return <Pressable key={leaf.id} testID={`night-cluster-${leaf.id}`}
      accessibilityRole="button" disabled={!onOpenSessions}
      accessibilityLabel={`Nhóm ${index + 1}, ${count} phiên ${status}, ${place}${title ? ', ' + title : ''}`}
      accessibilityHint="Mở danh sách phiên trong nhóm"
      onPress={() => onOpenSessions?.([...leaf.memberIds])}
      style={{
        position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size,
        alignItems: 'center', justifyContent: 'center',
      }}>
      {({ pressed }) => <View style={{
        width: diameter, height: diameter, borderRadius: diameter / 2, borderWidth: 1, borderColor,
        backgroundColor: pressed ? '#2B5771' : '#10263BF2', alignItems: 'center', justifyContent: 'center',
      }}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={{
          color: '#F2FAFF', fontSize: count >= 100 ? 11 : 12, lineHeight: 15, fontWeight: '700',
          fontVariant: ['tabular-nums'], includeFontPadding: false,
        }}>{count}</Text>
      </View>}
    </Pressable>;
  });
}

export default function NightVineCanvas({
  geometry, identity, sessionTypes, sessionQualities, color, groupedLeaves, fallback,
  sceneMode = 'garden', sceneHeight = 400, progress, windEnabled = true, onOpenSessions, workItemTitles,
}: Props) {
  const { isDark } = useAppTheme();
  const [width, setWidth] = useState(0);
  const background = useSafeSkiaImage(isDark ? nightAssets.window : nightAssets.windowDay);
  const pot = useSafeSkiaImage(nightAssets.pot);
  const atlas = useSafeSkiaImage(nightAssets.leaves, prepareLeafTexture);
  const tree = useMemo(() => makeNightVine(geometry, identity, sessionTypes, sessionQualities, groupedLeaves),
    [geometry, identity, sessionTypes, sessionQualities, groupedLeaves]);
  const bands = useMemo(() => stemBands(tree), [tree]);
  // Stage one can compact its own leaves even below the garden's density limit.
  const canOpenGroups = sceneMode === 'garden' && Boolean(onOpenSessions);
  const clusters = useMemo(() => canOpenGroups ? layoutNightClusters(tree, width, sceneHeight) : null,
    [tree, width, sceneHeight, canOpenGroups]);
  const interactive = Boolean(clusters?.length);
  const growth = temporaryLeaf(tree, sceneMode, progress);
  const { rootX, rootY, scale, potWidth } = nightViewport(tree, sceneMode, width, sceneHeight);
  const transform = [{ translateX: rootX }, { translateY: rootY }, { scale }];
  const frame = { width, height: sceneHeight };
  const layer = { ...frame, position: 'absolute' as const, left: 0, top: 0 };
  const close = sceneMode === 'focus' && rootY > sceneHeight;
  if (background.failed || pot.failed || atlas.failed) {
    return <>{fallback ?? <Text style={{ color: '#F1F6FF' }} accessibilityRole="alert">Không tải được hình cây tháng.</Text>}</>;
  }
  const moving = atlas.image && width > 0 ? (
    <View style={frame}>
      <Canvas style={frame} pointerEvents="none">
        <Group transform={transform}>
          <Foliage tree={tree} bands={bands} atlas={atlas.image} color={color} isDark={isDark} />
          {growth ? <Growth isDark={isDark} leaf={growth} /> : null}
        </Group>
      </Canvas>
      {clusters ? <ClusterButtons clusters={clusters} onOpenSessions={onOpenSessions} workItemTitles={workItemTitles} />
        : tree.leaves.filter(leaf => leaf.memberIds.length > 1).map(leaf => (
        <Text key={leaf.id} style={{
          position: 'absolute', left: rootX + leaf.base.x * scale - 9, top: rootY + leaf.base.y * scale - 9,
          minWidth: 18, lineHeight: 18, borderRadius: 9, overflow: 'hidden', textAlign: 'center',
          color: '#E9F7FF', backgroundColor: '#142F52', fontSize: 11, fontWeight: '700',
        }}>{leaf.memberIds.length}</Text>
      ))}
    </View>
  ) : null;
  return <View testID="skia-tree-preview" style={{ width: '100%', height: sceneHeight, justifyContent: 'center' }}
    onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    {width > 0 && background.image && pot.image && atlas.image ? (
      <View testID="skia-tree-stage" accessible={!interactive} accessibilityRole={interactive ? undefined : 'image'}
        accessibilityLabel={interactive ? undefined : 'Cây leo của tháng'}
        style={{ ...frame, overflow: 'hidden' }}>
        <Canvas style={frame} pointerEvents="none">
          <Image sampling={textureSampling()} image={background.image} fit="fill" x={close ? -width * 0.51 : 0} y={close ? -sceneHeight * 0.48 : 0}
            width={close ? width * 1.82 : width} height={close ? sceneHeight * 2.23 : sceneHeight} />
          {!close ? <Group transform={[{ translateX: rootX }, { translateY: rootY }]}>
            <Pot image={pot.image} width={potWidth} isDark={isDark} />
          </Group> : null}
          {tree.stake ? <Group transform={transform}>
            <Bamboo height={tree.height} />
            <Group clip={bambooShape(tree.height)}>
              <Path path={bands.stem} transform={[{ translateX: 1.4 }, { translateY: 3 }]} color="#291320" opacity={0.5} />
            </Group>
          </Group> : null}
        </Canvas>
        <View style={layer}>
          {windEnabled ? <TreeWind width={width} height={sceneHeight} rootY={rootY}
            crownHeight={tree.height * scale}>{moving}</TreeWind> : moving}
        </View>
        {/* Skia's web View only forwards style. Disable the whole RN layer
            so the foreground can never take a press meant for a count. */}
        <View testID="night-vine-front" pointerEvents="none" style={layer}>
          <Canvas style={frame}>
            {tree.stake && bands.rear ? <Group transform={transform}>
              <Group clip={bands.rear}><Bamboo height={tree.height} /></Group>
            </Group> : null}
            {!close ? <Group transform={[{ translateX: rootX }, { translateY: rootY }, { scale: potWidth / 1010 }]}>
              <Group clip={{ x: -180, y: 16, width: 360, height: 80 }}>
                <Image sampling={textureSampling()} image={pot.image} x={-627} y={-205} width={1254} height={1254} fit="fill" />
              </Group>
            </Group> : null}
          </Canvas>
        </View>
      </View>
    ) : <ActivityIndicator accessibilityLabel="Đang tải hình cây tháng" color="#9AD7FF" />}
  </View>;
}
