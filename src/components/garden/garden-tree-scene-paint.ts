import type { TreeSegment } from '@/domain/monthly-tree-engine';
import { getLeafShape, qualityTint, typeMotifColor, typeMotifPath } from './skia-leaf-styles';
import { skiaLeafPath, skiaLeafStemPoint, skiaSegmentPath, type SkiaSceneLeaf } from './skia-tree-scene';
import { petiolePath, taperedWoodPath } from './skia-wood-paint';

export const TREE_INK = {
  bark: '#8A5A3C',
  barkDark: '#6B422B',
  barkLight: '#B9825A',
  barkWarm: '#C08A5E',
  barkGrain: '#5C3A26',
  young: '#A9C7A2',
  withered: '#B98A5A',
  witheredDark: '#7A5233',
  pending: '#2C6D88',
  ground: '#9FBBCB',
  grass: '#6E9B82',
} as const;

export function blendColor(color: string, target: string, ratio: number): string {
  const from = color.replace('#', '');
  const to = target.replace('#', '');
  if (from.length !== 6 || to.length !== 6) return color;
  return `#${[0, 2, 4].map((index) => Math.round(
    parseInt(from.slice(index, index + 2), 16) * (1 - ratio) + parseInt(to.slice(index, index + 2), 16) * ratio,
  ).toString(16).padStart(2, '0')).join('')}`;
}

export type SceneViewBox = { x: number; y: number; width: number; height: number; value: string };

// The crown study has breathing room on every side. Keep a little more below
// the root collar for the soil shadow, but never let the tree look small.
export function gardenViewBox(bounds: { minX: number; minY: number; maxX: number; maxY: number }, groundY: number): SceneViewBox {
  const left = bounds.minX - 16;
  const top = bounds.minY - 10;
  const right = bounds.maxX + 16;
  const bottom = Math.max(bounds.maxY, groundY + 24) + 8;
  return { x: left, y: top, width: right - left, height: bottom - top, value: `${left} ${top} ${right - left} ${bottom - top}` };
}

export function leafRadius(leaf: SkiaSceneLeaf): number {
  // The trial sprites were about a third larger than the study's leaves.
  const scale = leaf.kind === 'withered' ? 1.04 : leaf.quality !== null && leaf.quality < 2 / 3 ? 1.08 : 1.15;
  return leaf.radius * scale;
}

export type LeafPaint = {
  id: string;
  path: string;
  petiole: string;
  fill: string;
  outline: string;
  outlineWidth: number;
  dashed: boolean;
  dash: string | undefined;
  veinPath: string;
  veinColor: string;
  veinWidth: number;
  veinTransform: string;
  shadePath: string;
  shadeColor: string;
  highlightPath: string;
  highlightWidth: number;
  witheredMark: string | null;
  witheredWidth: number;
  x: number;
  y: number;
  radius: number;
  angle: number;
  opacity: number;
  withered: boolean;
  pending: boolean;
};

function localVein(motif: ReturnType<typeof getLeafShape>['motif'], radius: number, simplified: boolean): string {
  if (motif !== 'none') return typeMotifPath(motif, radius * 0.94, simplified);
  return `M ${-0.56 * radius} 0 Q 0 ${-0.07 * radius} ${0.56 * radius} 0`;
}

// `px` is one rendered CSS pixel expressed in scene units. Fine strokes use it
// so a hairline stays a hairline on a phone and on a wide web card. `depth` is
// 0 at the top of the crown and 1 near the soil: lower leaves sit in shade.
export function paintLeaf(leaf: SkiaSceneLeaf, color: string, px: number, depth = 0.5): LeafPaint {
  const radius = leafRadius(leaf);
  const scaled: SkiaSceneLeaf = { ...leaf, radius };
  const shape = getLeafShape(leaf.taskType, leaf.quality);
  const young = leaf.kind === 'valid' && leaf.quality !== null && leaf.quality < 2 / 3;
  const rawFill = leaf.kind === 'withered' ? TREE_INK.withered
    : young ? TREE_INK.young
      : leaf.quality === null ? color : blendColor(qualityTint(color, leaf.quality), color, 0.42);
  const shaded = leaf.kind === 'valid' && !young ? blendColor(rawFill, '#1D4E6B', 0.06 + 0.16 * Math.max(0, Math.min(1, depth))) : rawFill;
  const pending = leaf.placement === 'pending';
  const fill = pending && leaf.kind === 'valid' ? blendColor(shaded, '#FFFFFF', 0.16) : shaded;
  const outline = leaf.kind === 'withered' ? TREE_INK.witheredDark
    : pending ? TREE_INK.pending
      : blendColor(fill, '#183348', 0.48);
  const center = leaf.center;
  const degrees = leaf.angle * 180 / Math.PI;
  const veinPath = localVein(shape.motif, radius, leaf.quality !== null && leaf.quality < 1 / 3);
  const shadePath = `M ${center.x - radius * 2} ${center.y + radius * 0.32} L ${center.x + radius * 2} ${center.y - radius * 0.46} L ${center.x + radius * 2} ${center.y + radius * 2} L ${center.x - radius * 2} ${center.y + radius * 2} Z`;
  const highlightPath = `M ${-0.60 * radius} ${-0.06 * radius} Q ${-0.20 * radius} ${-0.44 * radius} ${0.44 * radius} ${-0.12 * radius}`;
  return {
    id: leaf.id,
    path: skiaLeafPath(scaled),
    petiole: petiolePath(scaled),
    fill,
    outline,
    outlineWidth: Math.max(0.8, 0.95 * px),
    dashed: pending,
    dash: pending ? `${4.2 * px} ${3.2 * px}` : undefined,
    veinPath,
    veinColor: leaf.kind === 'withered' ? '#F3D7B3' : young ? '#315C45' : typeMotifColor(leaf.kind, leaf.quality),
    veinWidth: Math.max(0.7, 0.78 * px),
    veinTransform: `translate(${center.x} ${center.y}) rotate(${degrees}) scale(${shape.aspect} ${shape.crossAspect})`,
    shadePath,
    shadeColor: blendColor(fill, '#204A73', 0.38),
    highlightPath,
    highlightWidth: Math.max(0.8, 1.05 * px),
    witheredMark: leaf.kind === 'withered'
      ? `M ${center.x - radius * 0.24} ${center.y - radius * 0.24} L ${center.x + radius * 0.24} ${center.y + radius * 0.24} M ${center.x + radius * 0.24} ${center.y - radius * 0.24} L ${center.x - radius * 0.24} ${center.y + radius * 0.24}`
      : null,
    witheredWidth: Math.max(1.1, 1.35 * px),
    x: center.x,
    y: center.y,
    radius,
    angle: leaf.angle,
    opacity: leaf.opacity,
    withered: leaf.kind === 'withered',
    pending,
  };
}

export type WoodPaint = {
  outlinePath: string;
  basePath: string;
  highlightPath: string;
  highlightWidth: number;
  highlightOffsetX: number;
  highlightOffsetY: number;
  shadowPath: string;
  shadowWidth: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  grainPath: string;
  grainWidth: number;
  grainOffsetX: number;
  grainOffsetY: number;
  jointRadius: number;
};

export function paintWood(segment: TreeSegment & { control1?: { x: number; y: number }; control2?: { x: number; y: number } },
  startWidth: number, endWidth: number, trunk: boolean, px: number): WoodPaint {
  const dx = segment.x2 - segment.x1;
  const dy = segment.y2 - segment.y1;
  const length = Math.hypot(dx, dy) || 1;
  // Normal pointing to the lit (left) side of a mostly upward limb.
  const nx = dy / length;
  const ny = -dx / length;
  const reach = startWidth * 0.17;
  return {
    outlinePath: taperedWoodPath(segment, startWidth + 2.6 * px, endWidth + 1.3 * px, trunk),
    basePath: taperedWoodPath(segment, startWidth, endWidth, trunk),
    highlightPath: skiaSegmentPath(segment),
    highlightWidth: startWidth * (trunk ? 0.28 : 0.24),
    highlightOffsetX: nx * reach,
    highlightOffsetY: ny * reach,
    shadowPath: skiaSegmentPath(segment),
    shadowWidth: startWidth * (trunk ? 0.22 : 0.18),
    shadowOffsetX: -nx * reach * 0.9,
    shadowOffsetY: -ny * reach * 0.9,
    grainPath: skiaSegmentPath(segment),
    grainWidth: Math.max(0.8, 1.05 * px),
    grainOffsetX: -nx * startWidth * 0.06,
    grainOffsetY: -ny * startWidth * 0.06,
    jointRadius: Math.max(1, startWidth / 2),
  };
}

export function rootSegment(x: number, y: number, x2: number, y2: number, width: number): TreeSegment {
  return { x1: x, y1: y, x2, y2, width };
}

export function clockHands(x: number, y: number, radius: number): string {
  return `M ${x} ${y - radius * 0.58} L ${x} ${y} L ${x + radius * 0.46} ${y + radius * 0.24}`;
}

export function leafStemPoint(leaf: SkiaSceneLeaf): { x: number; y: number } {
  return skiaLeafStemPoint({ ...leaf, radius: leafRadius(leaf) });
}
