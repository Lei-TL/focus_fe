import React, { useContext, useMemo, useState } from 'react';
import { NightSceneContext } from './NightSceneContext';
import NightVineCanvas from './NightVineCanvas';
import { Platform, Text, View } from 'react-native';
import { Blend, BlendColor, Canvas, ColorMatrix, DashPathEffect, Group, Image, LinearGradient, Oval, Path, type SkImage, vec } from '@shopify/react-native-skia';

import type { SkiaTreePreviewProps } from './SkiaTreePreview';
import { skiaLeafLayers, skiaLeafPath, skiaLeafStemPoint, skiaSpriteFrame, type SkiaSceneLeaf } from './skia-tree-scene';
import { makeVineScene } from './vine-tree-scene';
import { getLeafShape, leafOutlinePoints, vineQualityTint, typeMotifColor, typeMotifPath } from './skia-leaf-styles';
import { leafFoldPlane, leafLightPlane, scoredVineLeafArt } from './skia-vine-leaf-art';
import { useSafeSkiaImage } from './use-safe-skia-image';
import { petiolePath } from './skia-wood-paint';
import { placeVineBadges } from './vine-badge-layout';
import { buildVineGroups, leafPolygon } from './vine-render-layout';
import { vinePoint } from './vine-lsystem';
import Svg, { Line } from 'react-native-svg';
import TreeWind from './TreeWind';

function blend(color: string, target: string, ratio: number) {
  const from = color.replace('#', ''); const to = target.replace('#', '');
  if (from.length !== 6 || to.length !== 6) return color;
  return `#${[0, 2, 4].map((i) => Math.round(parseInt(from.slice(i, i + 2), 16) * (1 - ratio) + parseInt(to.slice(i, i + 2), 16) * ratio).toString(16).padStart(2, '0')).join('')}`;
}

function leafVein(leaf: SkiaSceneLeaf): string {
  const { center: c, radius: r, angle } = leaf;
  const ux = Math.cos(angle); const uy = Math.sin(angle);
  return `M ${c.x - ux * r * 0.55} ${c.y - uy * r * 0.55} Q ${c.x} ${c.y} ${c.x + ux * r * 0.68} ${c.y + uy * r * 0.68}`;
}

function leafShade(leaf: SkiaSceneLeaf): string {
  const { center: c, radius: r } = leaf;
  return `M ${c.x - r * 2} ${c.y + r * 0.35} L ${c.x + r * 2} ${c.y - r * 0.45} L ${c.x + r * 2} ${c.y + r * 2} L ${c.x - r * 2} ${c.y + r * 2} Z`;
}

function WaitingGroupMarker({ group }: { group: { marker: { x: number; y: number } } }) {
  const r = 4;
  const { x, y } = group.marker;
  return <Group>
    <Oval x={x - r} y={y - r} width={2 * r} height={2 * r} color="#effbff" />
    <Oval x={x - r} y={y - r} width={2 * r} height={2 * r} style="stroke" strokeWidth={1} color="#164f77" />
    <Path path={`M ${x} ${y - r * 0.58} L ${x} ${y} L ${x + r * 0.46} ${y + r * 0.24}`} style="stroke" strokeWidth={1} strokeCap="round" color="#164f77" />
  </Group>;
}

function LeafTypeMark({ leaf, displayScale }: { leaf: SkiaSceneLeaf; displayScale: number }) {
  const shape = getLeafShape(leaf.taskType, leaf.quality);
  if (shape.neutral) return null;
  return <Group transform={[{ translateX: leaf.center.x }, { translateY: leaf.center.y }, { rotate: leaf.angle }, { scaleX: shape.aspect }, { scaleY: shape.crossAspect }, { scale: 0.72 }]}>
    <Path path={typeMotifPath(shape.motif, leaf.radius, leaf.quality !== null && leaf.quality < 1 / 3)} style="stroke" strokeWidth={Math.max(1.5, Math.min(4, 0.7 / displayScale))} strokeCap="round" strokeJoin="round" color={typeMotifColor(leaf.kind, leaf.quality)} opacity={0.4} />
  </Group>;
}

function ScoredLeaf({ leaf, quality, color }: { leaf: SkiaSceneLeaf; quality: number; color: string }) {
  const art = scoredVineLeafArt(quality);
  const hull = leafOutlinePoints(leaf.taskType, quality, leaf.radius);
  const side = hull.map(point => point.y);
  const stem = skiaLeafStemPoint(leaf);
  const shape = getLeafShape(leaf.taskType, quality);
  const scaleX = (hull[0].x - hull[32].x) * art.widthFit / art.length;
  // Fit the hand-drawn form inside its layout and collision footprint. Bring
  // the curved tip toward the existing axis, keeping the petiole fixed.
  const scaleY = (Math.max(...side) - Math.min(...side)) * art.heightFit / 56;
  const skewY = Math.atan(-art.tipY * 0.62 / art.length);
  const canopyTint = (paint: string) => blend(paint, color, 0.3);
  const vein = `M1 0 C29 1 62 -4 ${art.length - 5} ${art.tipY + 3}`;
  return <Group clip={skiaLeafPath(leaf)} opacity={leaf.opacity}>
    <Group transform={[{ translateX: stem.x }, { translateY: stem.y }, { rotate: leaf.angle }, { scaleX }, { scaleY }, { skewY }]}>
      <Path path={art.outline} color={canopyTint(art.fill)} />
      <Group clip={art.outline}>
        <Path path={art.underside} color={canopyTint(art.shadow)} />
        <Path path={leafLightPlane} color={canopyTint(art.light)} opacity={0.72} />
        {!art.folded ? <Path path={leafFoldPlane} color={canopyTint(art.fill)} opacity={0.85} /> : null}
        <Path path={vein} style="stroke" strokeWidth={3.4} strokeCap="round" color={canopyTint(art.light)} />
        {!shape.neutral ? <Group transform={[{ translateX: art.length * 0.48 }, { translateY: art.tipY * 0.45 }]}>
          <Path path={typeMotifPath(shape.motif, art.length * 0.48, art.folded)} style="stroke" strokeWidth={2.6} strokeCap="round" strokeJoin="round" color={canopyTint(art.light)} opacity={0.35} />
        </Group> : null}
      </Group>
      <Path path={art.outline} style="stroke" strokeWidth={2.8} strokeJoin="round" color={canopyTint(art.edge)} />
    </Group>
  </Group>;
}

function PaintedLeaf({ leaf, color, displayScale }: { leaf: SkiaSceneLeaf; color: string; displayScale: number }) {
  const variant = (leaf.id.charCodeAt(leaf.id.length - 1) || 0) % 3;
  const fill = leaf.kind === 'withered' ? '#a47048' : leaf.quality === null ? color : vineQualityTint(color, leaf.quality);
  const outline = blend(fill, '#183348', 0.48);
  const { center: c, radius: r } = leaf;
  return <Group opacity={leaf.opacity}>
    <Path path={skiaLeafPath(leaf)} style="fill" color={fill} />
    {leaf.kind === 'valid' ? <Group clip={skiaLeafPath(leaf)}><Path path={leafShade(leaf)} color={blend(fill, '#204a73', 0.4)} opacity={0.34} /></Group> : null}
    {leaf.placement !== 'pending' ? <Path path={skiaLeafPath(leaf)} style="stroke" strokeWidth={1.2} color={outline} opacity={0.45} /> : null}
    <Group clip={skiaLeafPath(leaf)}><LeafTypeMark leaf={leaf} displayScale={displayScale} /></Group>
    {leaf.kind === 'withered' ? <Path path={`M ${c.x - r * 0.24} ${c.y - r * 0.24} L ${c.x + r * 0.24} ${c.y + r * 0.24} M ${c.x + r * 0.24} ${c.y - r * 0.24} L ${c.x - r * 0.24} ${c.y + r * 0.24}`} style="stroke" strokeWidth={3} strokeCap="round" color="#583b2e" /> : null}
    {variant === 0 ? <Path path={leafVein(leaf)} style="stroke" strokeWidth={1.4} strokeCap="round" color="#e3f8ee" opacity={0.3} /> : null}
  </Group>;
}

const WITHERED_MATRIX = [
  0.393, 0.769, 0.189, 0, 0,
  0.349, 0.686, 0.168, 0, 0,
  0.272, 0.534, 0.131, 0, 0,
  0, 0, 0, 1, 0,
];

function SpriteLeaf({ leaf, color, image, variant, displayScale }: { leaf: SkiaSceneLeaf; color: string; image: SkImage; variant: number; displayScale: number }) {
  const { center, radius } = leaf;
  const frame = skiaSpriteFrame(leaf, variant);
  const tint = leaf.quality === null ? color : vineQualityTint(color, leaf.quality);
  const shape = getLeafShape(leaf.taskType, leaf.quality);
  const silhouette = skiaLeafPath(leaf);
  const fill = leaf.kind === 'withered' ? '#a47048' : tint;
  return <Group opacity={leaf.opacity}>
    <Path path={silhouette} color={fill} />
    <Group clip={silhouette}>
      <Group transform={[{ translateX: center.x }, { translateY: center.y }, { rotate: leaf.angle }, { scaleX: shape.aspect }, { scaleY: shape.crossAspect }, { scale: 1.35 }, { rotate: frame.rotation - leaf.angle }]}>
        <Image image={image} x={frame.x} y={frame.y} width={frame.width} height={frame.height} fit="contain" opacity={0.67}>
          {leaf.kind === 'withered' ? <ColorMatrix matrix={WITHERED_MATRIX} /> : <BlendColor color={tint} mode="modulate" />}
        </Image>
      </Group>
      <LeafTypeMark leaf={leaf} displayScale={displayScale} />
    </Group>
    {leaf.kind === 'withered' ? <Path path={`M ${center.x - radius * 0.24} ${center.y - radius * 0.24} L ${center.x + radius * 0.24} ${center.y + radius * 0.24} M ${center.x + radius * 0.24} ${center.y - radius * 0.24} L ${center.x - radius * 0.24} ${center.y + radius * 0.24}`} style="stroke" strokeWidth={4} strokeCap="round" color="#583b2e" /> : null}
  </Group>;
}

function LeafTwig({ leaf }: { leaf: SkiaSceneLeaf }) {
  return <Path path={petiolePath(leaf)} style="stroke" strokeWidth={leaf.placement === 'pending' ? 2.4 : 3} strokeCap="round" color={leaf.placement === 'pending' ? '#6897ae' : '#637e4f'} opacity={leaf.opacity} />;
}

const NO_SESSION_TYPES = new Map<string, string | null>();
const NO_SESSION_QUALITIES = new Map<string, number | null>();
const SUNLIGHT = ['#ffffff00', '#ffffff', '#ffffff', '#ffffff00'];

export function getVineViewport(width: number, platform: 'web' | 'native') {
  const height = 400;
  const bounds = platform === 'web' ? { left: 84, top: 92, right: 306, bottom: 536 } : { left: 0, top: 92, right: 390, bottom: 536 };
  const sceneWidth = bounds.right - bounds.left;
  const sceneHeight = bounds.bottom - bounds.top;
  const scale = width ? Math.min((width - 8) / sceneWidth, (height - 8) / sceneHeight) : 0;
  return { scale, tx: width ? (width - sceneWidth * scale) / 2 - bounds.left * scale : 0, ty: height - 4 - bounds.bottom * scale };
}

// Loaded only after the web CanvasKit bootstrap or the native opt-in.
// Context keeps the geometry memo stable while Focus publishes progress.
export default function SkiaTreeCanvas(props: SkiaTreePreviewProps) {
  const scene = useContext(NightSceneContext);
  if (scene) return <NightVineCanvas {...props} {...scene} />;
  return <DayVineCanvas {...props} />;
}

function DayVineCanvas({ geometry, identity, color, sessionTypes = NO_SESSION_TYPES, sessionQualities = NO_SESSION_QUALITIES, groupedLeaves = false }: SkiaTreePreviewProps) {
  const [width, setWidth] = useState<number | null>(null);
  const leafA = useSafeSkiaImage(require('../../../assets/tree/skia-anime-leaf-poc.png'));
  const leafB = useSafeSkiaImage(require('../../../assets/tree/skia-anime-leaf-poc-b.png'));
  const leafC = useSafeSkiaImage(require('../../../assets/tree/skia-anime-leaf-poc-c.png'));
  const assetError = leafA.failed || leafB.failed || leafC.failed;
  const scene = useMemo(() => makeVineScene(geometry, identity, sessionTypes, sessionQualities), [geometry, identity, sessionTypes, sessionQualities]);
  const groups = useMemo(() => buildVineGroups(scene.leaves, groupedLeaves || (geometry.levels === 1 && scene.leaves.length > 12)), [groupedLeaves, scene.leaves, geometry.levels]);
  const height = 400;
  // The pot uses the same scale and baseline at every growth stage.
  const { scale, tx, ty } = getVineViewport(width ?? 0, Platform.OS === 'web' ? 'web' : 'native');
  const trim = geometry.levels < 4
    ? Math.max(0, Math.min(210, Math.floor((480 - scene.height - 45) * scale + ty - 40)))
    : 0;
  // The clip is in screen pixels, but the beams and their shaders share scene coordinates.
  const sunlightTop = scale ? Math.max(68, (trim - ty) / scale) : 68;
  const images = [leafA.image, leafB.image, leafC.image];
  const selectedSprites = new Map(scene.leaves.map((leaf) => {
    const variant = images[leaf.spriteVariant] ? leaf.spriteVariant : images.findIndex((image) => image !== null);
    return [leaf.id, variant >= 0 ? { image: images[variant]!, variant } : null];
  }));
  const badges = useMemo(() => {
    if (!width || !scale) return [];
    const markers = scene.stems.filter(stem => stem.pending).map(stem => ({ x: stem.end.x * scale + tx, y: stem.end.y * scale + ty, radius: Math.max(4, 4 * scale) }));
    const cancelled = groups.filter(group => group.leaf.kind === 'withered').map(({ leaf }) => ({ x: leaf.center.x * scale + tx, y: leaf.center.y * scale + ty, radius: Math.max(4, leaf.radius * scale * 0.4) }));
    const silhouettes = groups.map(({ leaf }) => ({ id: leaf.id, polygon: leafPolygon(leaf).map(point => ({ x: point.x * scale + tx, y: point.y * scale + ty })) }));
    const trunk = scene.graph.axis.flatMap(edge => [0, 0.25, 0.5, 0.75, 1].map(t => { const point = vinePoint(edge, t); return { x: point.x * scale + tx, y: point.y * scale + ty, radius: Math.max(2, scene.axisWidth * scale / 2) }; }));
    silhouettes.push({ id: 'pot', polygon: [{ x: 140 * scale + tx, y: 472 * scale + ty }, { x: 250 * scale + tx, y: 472 * scale + ty }, { x: 250 * scale + tx, y: 520 * scale + ty }, { x: 140 * scale + tx, y: 520 * scale + ty }] });
    return placeVineBadges(groups.filter(group => group.count > 1).map(({ leaf }) => ({ id: leaf.id, x: leaf.center.x * scale + tx, y: leaf.center.y * scale + ty })), [...markers, ...cancelled, ...trunk], width, height, silhouettes);
  }, [groups, scene, width, height, scale, tx, ty]);

  return <View testID="skia-tree-preview" onLayout={(event) => { const measured = event.nativeEvent.layout.width; if (measured > 12) setWidth((current) => current !== null && Math.abs(current - measured) < 0.5 ? current : measured); }}>
    {width && scale ? <View testID="skia-tree-stage" accessible accessibilityRole="image" accessibilityLabel="Cây leo của tháng" style={{ width, height: height - trim, overflow: 'hidden' }}>
      <View style={{ width, height, top: -trim }}>
      <Canvas style={{ width, height }}>
      <Path path={`M 0 0 H ${width} V ${height} H 0 Z`} color="#e6f3fa" />
      <Group transform={[{ translateX: tx }, { translateY: ty }, { scale }]}>
        <Group>
          <Blend mode="srcIn">
            <LinearGradient start={vec(0, sunlightTop + 2)} end={vec(0, 492)} colors={SUNLIGHT} positions={[0, 0.3, 0.65, 1]} />
            <LinearGradient start={vec(-tx / scale + 2, 0)} end={vec((width - tx) / scale - 2, 0)} colors={SUNLIGHT} positions={[0, 0.14, 0.86, 1]} />
          </Blend>
          <Path path="M -45 68 H 47 L 289 494 H 165 Z" opacity={0.42} />
          <Path path="M 61 68 H 90 L 326 494 H 301 Z" opacity={0.24} />
        </Group>
        <Path path="M -60 501 H 450 V 560 H -60 Z" color="#e1ebef" />
        <Path path="M -60 501 H 450" style="stroke" strokeWidth={1.4} color="#ffffff" opacity={0.8} />
        <Path path="M -60 524 H 450 V 560 H -60 Z" color="#cbdce6" />
        <Oval x={132} y={504} width={135} height={17} color="#7492a3" opacity={0.24} />
        {scene.frame ? <Path path={scene.frame} style="stroke" strokeWidth={2.3} strokeCap="round" color="#b2977c" /> : null}
      </Group>
      </Canvas>
      <View style={{ position: 'absolute', left: 0, top: 0 }}>
      <TreeWind width={width} height={height} rootY={480 * scale + ty} crownHeight={scene.height * scale}><View style={{ width, height }}><Canvas style={{ width, height }}>
      <Group transform={[{ translateX: tx }, { translateY: ty }, { scale }]}>
        {scene.axisBody ? <Path path={scene.axisBody} style="stroke" strokeWidth={scene.axisWidth} strokeCap="round" strokeJoin="round" color="#806047" /> : null}
        <Path path={scene.axisTip} style="stroke" strokeWidth={scene.axisWidth * 0.65} strokeCap="round" strokeJoin="round" color="#806047" />
        {scene.tendril ? <Path path={scene.tendril} style="stroke" strokeWidth={Math.max(0.8, scene.axisWidth * 0.28)} strokeCap="round" color="#806047" /> : null}
        <Path path={scene.axis} style="stroke" strokeWidth={1.2} strokeCap="round" color="#c2a07b" opacity={0.75} />
        {scene.ties.map((path, i) => <Path key={`tie-${i}`} path={path} style="stroke" strokeWidth={1.3} strokeCap="round" color="#647a63" />)}
        {scene.stems.map(stem => <Path key={stem.id} path={stem.path} style="stroke" strokeWidth={stem.pending ? 1.8 : 3.2} strokeCap="round" color={stem.pending ? '#779aaa' : '#806047'}>{stem.pending ? <DashPathEffect intervals={[4, 4]} /> : null}</Path>)}
        {skiaLeafLayers(groups.map(group => group.leaf)).map(({ kind, leaf }) => {
          if (kind === 'twig') return <LeafTwig key={`twig-${leaf.id}`} leaf={leaf} />;
          if (leaf.kind === 'valid' && leaf.quality !== null) return <ScoredLeaf key={`leaf-${leaf.id}`} leaf={leaf} quality={leaf.quality} color={color} />;
          const selected = selectedSprites.get(leaf.id);
          return selected
            ? <SpriteLeaf key={`leaf-${leaf.id}`} leaf={leaf} color={color} image={selected.image} variant={selected.variant} displayScale={scale} />
            : <PaintedLeaf key={`leaf-${leaf.id}`} leaf={leaf} color={color} displayScale={scale} />;
        })}
        {scene.stems.filter(stem => stem.pending).map(stem => <WaitingGroupMarker key={`waiting-${stem.id}`} group={{ marker: stem.end }} />)}
      </Group>
    </Canvas><Svg pointerEvents="none" width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>{badges.map(badge => <Line key={badge.id} x1={badge.anchorX} y1={badge.anchorY} x2={badge.x} y2={badge.y} stroke="#658ba0" strokeWidth={0.7} opacity={0.7} />)}</Svg>{groups.filter(group => group.count > 1).map(({ leaf, count }) => {
      const badge = badges.find(item => item.id === leaf.id)!;
      return <Text key={`group-count-${leaf.id}`} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: badge.x - 7, top: badge.y - 7, width: 14, height: 14, borderRadius: 7, borderWidth: 0.5, borderColor: '#89afbf', overflow: 'hidden', backgroundColor: '#edf8fc', color: '#17455e', fontSize: 10, lineHeight: 13, fontWeight: '700', textAlign: 'center' }}>{count}</Text>;
    })}</View></TreeWind>
      </View>
      <Canvas style={{ width, height, position: 'absolute', left: 0, top: 0 }}>
        <Group transform={[{ translateX: tx }, { translateY: ty }, { scale }]}>
          <Path path="M 145 478 Q 195 490 245 478 L 236 514 Q 195 523 154 514 Z" color="#946a53" />
          <Path path="M 145 480 Q 155 483 171 484 L 175 517 Q 164 516 154 514 Z" color="#d5a78a" opacity={0.36} />
          <Path path="M 144 475 Q 195 486 246 475 L 246 484 Q 195 495 144 484 Z" color="#bb8e6e" />
          <Path path="M 147 476 Q 195 488 242 476" style="stroke" strokeWidth={1.1} color="#e1bca2" />
        </Group>
      </Canvas>
      </View>
    </View> : <View style={{ height }} />}
    {assetError ? <Text accessibilityRole="alert">Một hình lá không tải được; cây dùng lá vector thay thế.</Text> : null}
    {groups.some(group => group.count > 1) ? <Text>Trong cụm, lá đại diện cho một phiên; xem danh sách để biết chất lượng từng phiên.</Text> : null}
  </View>;
}
