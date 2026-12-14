import type { SkiaSceneLeaf } from './skia-tree-scene';
import { getLeafShape, leafOutlinePoints } from './skia-leaf-styles';

export type VinePoint = { x: number; y: number };
type Bounds = { minX: number; maxX: number; minY: number; maxY: number };
type Segment = Bounds & { start: VinePoint; end: VinePoint };
type PolygonBounds = Bounds & { segments?: Segment[] };
const polygonCache = new WeakMap<VinePoint[], PolygonBounds>();
const intersectionTolerance = 1e-8;
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

function polygonBounds(points: VinePoint[]): PolygonBounds {
  const cached = polygonCache.get(points);
  if (cached) return cached;
  const bounds: PolygonBounds = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
  for (const { x, y } of points) {
    bounds.minX = Math.min(bounds.minX, x);
    bounds.maxX = Math.max(bounds.maxX, x);
    bounds.minY = Math.min(bounds.minY, y);
    bounds.maxY = Math.max(bounds.maxY, y);
  }
  polygonCache.set(points, bounds);
  return bounds;
}

function polygonSegments(points: VinePoint[], bounds: PolygonBounds): Segment[] {
  return bounds.segments ??= points.map((start, index) => {
    const end = points[(index + 1) % points.length];
    return {
      start,
      end,
      minX: Math.min(start.x, end.x),
      maxX: Math.max(start.x, end.x),
      minY: Math.min(start.y, end.y),
      maxY: Math.max(start.y, end.y),
    };
  });
}

function boundsAreSeparate(a: Bounds, b: Bounds) {
  return a.maxX + intersectionTolerance < b.minX || b.maxX + intersectionTolerance < a.minX ||
    a.maxY + intersectionTolerance < b.minY || b.maxY + intersectionTolerance < a.minY;
}

function side(p: VinePoint, q: VinePoint, r: VinePoint) {
  return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
}

function onSegment(segment: Segment, point: VinePoint, turn: number) {
  return Math.abs(turn) < intersectionTolerance &&
    point.x >= segment.minX - intersectionTolerance && point.x <= segment.maxX + intersectionTolerance &&
    point.y >= segment.minY - intersectionTolerance && point.y <= segment.maxY + intersectionTolerance;
}

function convexHull(points: VinePoint[]): VinePoint[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (a: VinePoint, b: VinePoint, c: VinePoint) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const half = (input: VinePoint[]) => {
    const result: VinePoint[] = [];
    for (const point of input) { while (result.length >= 2 && cross(result[result.length - 2], result[result.length - 1], point) <= 0) result.pop(); result.push(point); }
    return result;
  };
  const lower = half(sorted), upper = half([...sorted].reverse());
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** The same shape/aspect/rotation as the Canvas silhouette. */
export function leafPolygon(leaf: SkiaSceneLeaf): VinePoint[] {
  const { center, angle, radius } = leaf; const cos = Math.cos(angle), sin = Math.sin(angle);
  const shape = getLeafShape(leaf.taskType, leaf.quality);
  // Canceled artwork is a cubic, conservatively enclosed by its control hull.
  const points = leaf.kind === 'withered'
    ? convexHull([[-1, 0], [-0.35, 0.58], [0.45, 0.64], [1, 0], [0.38, -0.12], [0.55, -0.38], [0.1, -0.63], [-0.35, -0.58]].map(([x, y]) => ({ x: x * radius * 0.85 * shape.aspect, y: y * radius * 1.25 * shape.crossAspect })))
    : leafOutlinePoints(leaf.taskType, leaf.quality, radius);
  return points.map(point => ({ x: center.x + point.x * cos - point.y * sin, y: center.y + point.x * sin + point.y * cos }));
}

function pointInside(point: VinePoint, polygon: VinePoint[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
export function polygonsIntersect(a: VinePoint[], b: VinePoint[]): boolean {
  const x = polygonBounds(a), y = polygonBounds(b);
  if (x.maxX < y.minX || y.maxX < x.minX || x.maxY < y.minY || y.maxY < x.minY) return false;
  const otherSegments = polygonSegments(b, y);
  for (const segment of polygonSegments(a, x)) {
    // A segment outside the other polygon's bounds cannot reach any of its segments.
    if (boundsAreSeparate(segment, y)) continue;
    for (const other of otherSegments) {
      if (boundsAreSeparate(segment, other)) continue;
      const p1 = side(segment.start, segment.end, other.start);
      const p2 = side(segment.start, segment.end, other.end);
      const q1 = side(other.start, other.end, segment.start);
      const q2 = side(other.start, other.end, segment.end);
      if ((p1 * p2 < 0 && q1 * q2 < 0) ||
        onSegment(segment, other.start, p1) || onSegment(segment, other.end, p2) ||
        onSegment(other, segment.start, q1) || onSegment(other, segment.end, q2)) return true;
    }
  }
  return pointInside(a[0], b) || pointInside(b[0], a);
}

export function buildVineGroups(leaves: SkiaSceneLeaf[], dense: boolean) {
  const buckets = new Map<string, SkiaSceneLeaf[]>();
  for (const leaf of [...leaves].sort((a, b) => compare(a.id, b.id))) {
    const key = JSON.stringify([leaf.workItemId, leaf.placement, leaf.kind]);
    buckets.set(key, [...(buckets.get(key) ?? []), leaf]);
  }
  const out: { leaf: SkiaSceneLeaf; count: number; members: SkiaSceneLeaf[] }[] = [];
  for (const bucket of buckets.values()) {
    const remaining = [...bucket];
    while (remaining.length) {
      const members = [remaining.shift()!];
      for (let i = 0; i < members.length; i++) for (let j = remaining.length - 1; j >= 0; j--) {
        if (dense || polygonsIntersect(leafPolygon(members[i]), leafPolygon(remaining[j]))) members.push(...remaining.splice(j, 1));
      }
      members.sort((a, b) => compare(a.id, b.id));
      out.push({ leaf: members[Math.floor(members.length / 2)], count: members.length, members });
    }
  }
  // Choose a real member only, without changing its quality, size or anchor.
  // Two bounded passes can improve visibility while preserving the partition.
  for (let pass = 0; pass < 2; pass++) for (const group of out) {
    if (group.members.length < 2) continue;
    const others = out.filter(other => other !== group).map(other => ({ leaf: other.leaf, polygon: leafPolygon(other.leaf) }));
    const score = (candidate: SkiaSceneLeaf) => {
      const polygon = leafPolygon(candidate);
      return others.reduce((sum, other) => sum + (polygonsIntersect(polygon, other.polygon) ? (other.leaf.kind === 'withered' ? 3 : 1) : 0), 0);
    };
    let best = group.leaf, bestScore = score(best);
    for (const candidate of group.members) {
      const next = score(candidate);
      if (next < bestScore) { best = candidate; bestScore = next; }
    }
    group.leaf = best;
  }
  return out.sort((a, b) => compare(a.leaf.id, b.leaf.id));
}
