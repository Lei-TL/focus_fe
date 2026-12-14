import type { TreeSegment } from '@/domain/monthly-tree-engine';
import { skiaLeafStemPoint, skiaSegmentControls, type SkiaSceneLeaf } from './skia-tree-scene';

type Point = { x: number; y: number };
const xy = (point: Point) => `${+point.x.toFixed(2)} ${+point.y.toFixed(2)}`;

export function petiolePath(leaf: SkiaSceneLeaf) {
  const tip = skiaLeafStemPoint(leaf);
  const base = leaf.anchor;
  const rise = Math.min(4, Math.hypot(tip.x - base.x, tip.y - base.y) * 0.08);
  return `M ${xy(base)} Q ${xy({ x: (base.x + tip.x) / 2, y: (base.y + tip.y) / 2 - rise })} ${xy(tip)}`;
}

// Interpolate measured points on both sides of the actual bent limb. A pair
// of offset endpoints alone pinches badly on an S-shaped centreline.
function contour(points: Point[]) {
  let path = '';
  for (let i = 1; i < points.length; i++) {
    const before = points[Math.max(0, i - 2)];
    const start = points[i - 1];
    const end = points[i];
    const after = points[Math.min(i + 1, points.length - 1)];
    path += ` C ${xy({ x: start.x + (end.x - before.x) / 6, y: start.y + (end.y - before.y) / 6 })} ${xy({ x: end.x - (after.x - start.x) / 6, y: end.y - (after.y - start.y) / 6 })} ${xy(end)}`;
  }
  return path;
}

export function taperedWoodPath(segment: TreeSegment, startWidth: number, endWidth: number, trunk = false) {
  const { x1, y1, x2, y2 } = segment;
  const { control1: a, control2: b } = skiaSegmentControls(segment);
  const at = (t: number, offset = 0): Point => {
    const u = 1 - t;
    const x = u ** 3 * x1 + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t ** 3 * x2;
    const y = u ** 3 * y1 + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t ** 3 * y2;
    const dx = u * u * (a.x - x1) + 2 * u * t * (b.x - a.x) + t * t * (x2 - b.x);
    const dy = u * u * (a.y - y1) + 2 * u * t * (b.y - a.y) + t * t * (y2 - b.y);
    const length = Math.hypot(dx, dy) || 1;
    // A trunk meets level soil. Flatten the base normal progressively as
    // the wood fans into the root collar, even on a pronounced lean.
    const flare = trunk ? Math.max(0, 1 - t / 0.23) ** 2 : 0;
    const nx = (-dy / length) * (1 - flare) + flare;
    const ny = dx / length * (1 - flare);
    const taper = trunk ? t ** 1.65 : t;
    const width = (startWidth + (endWidth - startWidth) * taper) * (1 + flare * 0.32);
    return { x: x + nx * width * offset, y: y + ny * width * offset };
  };
  const steps = trunk ? 10 : 5;
  const edge = (offset: number, from = 0, to = 1) => Array.from({ length: steps + 1 }, (_, i) => at(from + (to - from) * i / steps, offset));
  const left = edge(-0.5);
  const right = edge(0.5).reverse();
  const root = (x: number, y: number) => xy({ x: x1 + x * startWidth, y: y1 + y * startWidth });
  // Both feet and the nearer buttress belong to the same closed silhouette.
  // The unequal toes keep the contact patch from reading as a flat ellipse.
  const foot = trunk
    ? ` Q ${root(0.78, 0.08)} ${root(1.14, 0.10)} L ${root(1.29, 0.17)} Q ${root(1.02, 0.13)} ${root(0.76, 0.16)} L ${root(0.48, 0.11)} Q ${root(0.28, 0.08)} ${root(0.15, 0.23)} L ${root(-0.02, 0.25)} Q ${root(0.02, 0.13)} ${root(-0.18, 0.11)} Q ${root(-0.38, 0.08)} ${root(-0.64, 0.18)} L ${root(-0.79, 0.18)} L ${root(-0.66, 0.10)} Q ${root(-0.97, 0.15)} ${root(-1.28, 0.14)} Q ${root(-0.86, 0.04)} ${xy(left[0])}`
    : '';
  return `M ${xy(left[0])}${contour(left)} L ${xy(right[0])}${contour(right)}${foot} Z`;
}
