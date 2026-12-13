import React, { useMemo, useState } from 'react';
import { ActivityIndicator, PixelRatio, Text, View } from 'react-native';
import { Canvas, FilterMode, MipmapMode, ColorMatrix, DashPathEffect, Group, Image, LinearGradient, Oval, Path, Skia, vec, type SkImage } from '@shopify/react-native-skia';

import { nightAssets } from './night-assets';
import { makeNightVine, nightViewport, temporaryLeaf, type NightLeaf, type NightVine } from './night-vine-geometry';
import type { SkiaTreePreviewProps } from './SkiaTreePreview';
import TreeWind from './TreeWind';
import { useSafeSkiaImage } from './use-safe-skia-image';
import { vinePoint, type VinePoint } from './vine-lsystem';

type Props = SkiaTreePreviewProps & {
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

function leafFilter(color: string) {
  if (!/^#[a-f\d]{6}$/i.test(color)) return undefined;
  const gain = (i: number) => 0.9 + 0.1 * parseInt(color.slice(i, i + 2), 16) / 255;
  return [gain(1), 0, 0, 0, 0, 0, gain(3), 0, 0, 0, 0, 0, gain(5), 0, 0, 0, 0, 0, 1, 0];
}

function Blade({ leaf, atlas, tint }: { leaf: NightLeaf; atlas: SkImage; tint?: number[] }) {
  const { base, side, angle, length, width, sprite } = leaf;
  const colors = leaf.kind === 'withered' ? withered : leaf.quality === null ? unscored : tint;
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

function Bamboo({ height }: { height: number }) {
  return <Group>
    <Path path={`M -6 4 L -5 ${-height} Q 0 ${-height - 3} 5 ${-height} L 6 4 Z`}>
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

function Pot({ image, width }: { image: SkImage; width: number }) {
  // Scale the visible 1010px rim, keeping the soil at (627,205) under the stake.
  return <Group transform={[{ scale: width / 1010 }]}>
    <Path path="M -285 923 L 222 850 L 1232 1062 L 931 1340 Z">
      <LinearGradient start={vec(10, 920)} end={vec(1100, 1170)} colors={['#170E24BE', '#0F142C00']} />
    </Path>
    <Oval x={-345} y={886} width={737} height={92} color="#170D22" opacity={0.34} />
    <Oval x={-316} y={892} width={654} height={72} color="#140712" opacity={0.56} />
    <Image sampling={textureSampling()} image={image} x={-627} y={-205} width={1254} height={1254} fit="fill" />
    <Oval x={-85} y={-10} width={144} height={21} color="#210F13" opacity={0.58} />
  </Group>;
}

const xy = ({ x, y }: VinePoint) => `${x} ${y}`;

// Sample the same cubics as the shoot anchors. Offset along the local normal
// for a tapered trunk with a warm lit edge, including the inside of each turn.
function stemBands(tree: NightVine) {
  const points = [tree.axis[0].start];
  for (const edge of tree.axis) {
    for (let i = 1; i <= 12; i++) points.push(vinePoint(edge, i / 12));
  }
  const last = points.length - 1;
  const sections = points.map((point, i) => {
    const before = points[Math.max(0, i - 1)], after = points[Math.min(last, i + 1)];
    const dx = after.x - before.x, dy = after.y - before.y;
    const radius = tree.stemWidth * (0.5 - 0.31 * i / last);
    const scale = radius / Math.hypot(dx, dy);
    return (offset: number) => xy({ x: point.x + offset * dy * scale, y: point.y - offset * dx * scale });
  });
  const band = (from: number, to: number) => 'M ' + sections.map(at => at(from)).join(' L ')
    + ' L ' + sections.map(at => at(to)).reverse().join(' L ') + ' Z';
  return [band(1, -1), band(0.86, -0.48), band(0.78, 0.42)];
}

// Only the far half-turns pass behind the fixed pole. The front rim also
// occludes the foot of the vine. Neither needs a second animated scene.
function foreground(tree: NightVine) {
  return tree.axis.filter(edge => edge.start.x > 0 && edge.end.x <= 0).map(edge => {
    const y = vinePoint(edge, edge.start.x / (edge.start.x - edge.end.x)).y;
    return `M -7 ${y - 12} h 14 v 24 h -14 Z`;
  }).join(' ');
}

function petiole(start: VinePoint, base: VinePoint) {
  const x = start.x + (base.x - start.x) * 0.44;
  return `M ${xy(start)} Q ${x} ${Math.min(start.y, base.y) - 6} ${xy(base)}`;
}

function Growth({ leaf }: { leaf: NonNullable<ReturnType<typeof temporaryLeaf>> }) {
  const { start, base, length, tip } = leaf;
  const angle = Math.atan2(tip.y - base.y, tip.x - base.x);
  const shape = `M 0 0 C ${-0.05 * length} ${-0.44 * length} ${0.43 * length} ${-0.31 * length} ${length} 0 C ${0.53 * length} ${0.13 * length} ${0.29 * length} ${0.53 * length} 0 0 Z`;
  return <Group>
    <Path path={petiole(start, base)} style="stroke" strokeWidth={1.4} color="#B4C98C" />
    <Group transform={[{ translateX: base.x }, { translateY: base.y }, { rotate: angle }]}>
      <Path path={shape} color="#43E9F9" opacity={0.10} />
      <Path path={shape} color="#76F4FF" style="stroke" strokeWidth={1.32} strokeCap="round">
        <DashPathEffect intervals={[2.1, 2.2]} />
      </Path>
    </Group>
  </Group>;
}

function Foliage({ tree, atlas, color }: { tree: NightVine; atlas: SkImage; color: string }) {
  const [stem, bark, glint] = useMemo(() => stemBands(tree), [tree]);
  const tint = useMemo(() => leafFilter(color), [color]);
  return <Group>
    <Path path={stem} color="#321E24" />
    <Path path={bark} color="#8F5136" />
    <Path path={glint} color="#F1AF65" />
    {tree.shoots.map(shoot => (
      <Path key={shoot.id} path={`M ${xy(shoot.start)} C ${xy(shoot.control)} ${xy(shoot.control2)} ${xy(shoot.end)}`}
        style="stroke" strokeWidth={1.7} strokeCap="round" color={shoot.pending ? '#9CD4ED' : '#A47F54'}>
        {shoot.pending ? <DashPathEffect intervals={[3.4, 3.1]} /> : null}
      </Path>
    ))}
    {tree.leaves.map(leaf => {
      const path = petiole(leaf.start, leaf.base);
      return <Group key={leaf.id}>
        <Path path={path} style="stroke" strokeWidth={1.7} strokeCap="round" color="#162F3E" />
        <Path path={path} style="stroke" strokeWidth={0.8} color={leaf.placement === 'pending' ? '#C4EBFF' : '#B4BC86'} />
      </Group>;
    })}
    {tree.leaves.map(leaf => <Blade key={leaf.id} leaf={leaf} atlas={atlas} tint={tint} />)}
  </Group>;
}

export default function NightVineCanvas({
  geometry, identity, sessionTypes, sessionQualities, color, groupedLeaves, fallback,
  sceneMode = 'garden', sceneHeight = 400, progress, windEnabled = true,
}: Props) {
  const [width, setWidth] = useState(0);
  const background = useSafeSkiaImage(nightAssets.window);
  const pot = useSafeSkiaImage(nightAssets.pot);
  const atlas = useSafeSkiaImage(nightAssets.leaves, prepareLeafTexture);
  const tree = useMemo(() => makeNightVine(geometry, identity, sessionTypes, sessionQualities, groupedLeaves),
    [geometry, identity, sessionTypes, sessionQualities, groupedLeaves]);
  const occlusion = useMemo(() => foreground(tree), [tree]);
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
      <Canvas style={frame}>
        <Group transform={transform}>
          <Foliage tree={tree} atlas={atlas.image} color={color} />
          {growth ? <Growth leaf={growth} /> : null}
        </Group>
      </Canvas>
      {tree.leaves.filter(leaf => leaf.memberIds.length > 1).map(leaf => (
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
      <View testID="skia-tree-stage" accessible accessibilityRole="image" accessibilityLabel="Cây leo của tháng"
        style={{ ...frame, overflow: 'hidden' }}>
        <Canvas style={frame}>
          <Image sampling={textureSampling()} image={background.image} fit="fill" x={close ? -width * 0.51 : 0} y={close ? -sceneHeight * 0.48 : 0}
            width={close ? width * 1.82 : width} height={close ? sceneHeight * 2.23 : sceneHeight} />
          {!close ? <Group transform={[{ translateX: rootX }, { translateY: rootY }]}>
            <Pot image={pot.image} width={potWidth} />
          </Group> : null}
          {tree.stake ? <Group transform={transform}><Bamboo height={tree.height} /></Group> : null}
        </Canvas>
        <View style={layer}>
          {windEnabled ? <TreeWind width={width} height={sceneHeight} rootY={rootY}
            crownHeight={tree.height * scale}>{moving}</TreeWind> : moving}
        </View>
        <Canvas style={layer}>
          {tree.stake && occlusion ? <Group transform={transform}>
            <Group clip={occlusion}><Bamboo height={tree.height} /></Group>
          </Group> : null}
          {!close ? <Group transform={[{ translateX: rootX }, { translateY: rootY }, { scale: potWidth / 1010 }]}>
            <Group clip={{ x: -180, y: 16, width: 360, height: 80 }}>
              <Image sampling={textureSampling()} image={pot.image} x={-627} y={-205} width={1254} height={1254} fit="fill" />
            </Group>
          </Group> : null}
        </Canvas>
      </View>
    ) : <ActivityIndicator accessibilityLabel="Đang tải hình cây tháng" color="#9AD7FF" />}
  </View>;
}
