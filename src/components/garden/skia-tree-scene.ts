import type { MonthlyTreeGeometry, TreeBranch, TreeLeaf, TreeSegment } from '@/domain/monthly-tree-engine';
import { getLeafShape, isYoungLeaf, leafOutlinePoints, smoothOutlinePath } from './skia-leaf-styles';

type Point = { x: number; y: number };
type CubicSegment = TreeSegment & { control1: Point; control2: Point };
export type SkiaSceneLeaf = {
  id: string;
  workItemId: string;
  spriteVariant: number;
  quality: number | null;
  taskType: string | null;
  anchor: Point;
  center: Point;
  radius: number;
  angle: number;
  kind: TreeLeaf['kind'];
  placement: TreeLeaf['placement'];
  opacity: number;
};
type LeafLayer = { kind: 'twig' | 'leaf'; leaf: SkiaSceneLeaf };
export function groupNearbyLeaves(leaves: SkiaSceneLeaf[]): SkiaSceneLeaf[][] {
  const buckets = new Map<string, SkiaSceneLeaf[]>();
  for (const leaf of leaves) {
    const key = JSON.stringify([leaf.workItemId, leaf.placement, leaf.kind]);
    const bucket = buckets.get(key) ?? [];
    bucket.push(leaf);
    buckets.set(key, bucket);
  }
  const groups: SkiaSceneLeaf[][] = [];
  for (const bucket of buckets.values()) {
    const remaining = [...bucket];
    while (remaining.length) {
      const members = [remaining.shift()!];
      for (let i = 0; i < members.length; i++) {
        for (let j = remaining.length - 1; j >= 0; j--) {
          const other = remaining[j];
          if (Math.hypot(other.center.x - members[i].center.x, other.center.y - members[i].center.y) < (other.radius + members[i].radius) * 0.85) {
            members.push(other);
            remaining.splice(j, 1);
          }
        }
      }
      groups.push(members);
    }
  }
  return groups;
}
export function skiaLeafLayers(leaves: SkiaSceneLeaf[]): LeafLayer[] {
  return [
    ...leaves.map((leaf): LeafLayer => ({ kind: 'twig', leaf })),
    ...leaves.map((leaf): LeafLayer => ({ kind: 'leaf', leaf })),
  ];
}

// Each 1536×1024 source has its own hand-measured stem and tip. Align the
// physical leaf axis rather than the transparent image rectangle's centre.
const SPRITE_AXES = [
  { stem: { x: 367, y: 930 }, tip: { x: 1218, y: 106 }, alphaArea: 0.278007 },
  { stem: { x: 490, y: 850 }, tip: { x: 1135, y: 163 }, alphaArea: 0.497001 },
  { stem: { x: 410, y: 887 }, tip: { x: 1195, y: 118 }, alphaArea: 0.242823 },
  { stem: { x: 522, y: 738 }, tip: { x: 1014, y: 275 }, alphaArea: 0.360392 },
];

export function skiaSpriteFrame(leaf: SkiaSceneLeaf, variant = 0) {
  const { stem, tip, alphaArea } = SPRITE_AXES[variant] ?? SPRITE_AXES[0];
  const dx = tip.x - stem.x; const dy = tip.y - stem.y;
  // Match opaque silhouette area rather than length alone: the sprites have
  // visibly different widths, and equal axes would misrepresent quality.
  const scale = 2.6 * leaf.radius * Math.sqrt(SPRITE_AXES[0].alphaArea / alphaArea) / Math.hypot(dx, dy);
  return { x: -(stem.x + tip.x) * scale / 2, y: -(stem.y + tip.y) * scale / 2,
    width: 1536 * scale, height: 1024 * scale, rotation: leaf.angle - Math.atan2(dy, dx) };
}

export function skiaSpriteStemPoint(leaf: SkiaSceneLeaf, variant = 0): Point {
  const { stem } = SPRITE_AXES[variant] ?? SPRITE_AXES[0];
  const frame = skiaSpriteFrame(leaf, variant);
  const x = frame.x + stem.x * frame.width / 1536;
  const y = frame.y + stem.y * frame.height / 1024;
  const relative = frame.rotation - leaf.angle;
  const aspect = getLeafShape(leaf.taskType, leaf.quality);
  const axisX = (x * Math.cos(relative) - y * Math.sin(relative)) * aspect.aspect;
  const axisY = (x * Math.sin(relative) + y * Math.cos(relative)) * aspect.crossAspect;
  return { x: leaf.center.x + axisX * Math.cos(leaf.angle) - axisY * Math.sin(leaf.angle),
    y: leaf.center.y + axisX * Math.sin(leaf.angle) + axisY * Math.cos(leaf.angle) };
}

export function skiaLeafStemPoint(leaf: SkiaSceneLeaf): Point {
  const shape = getLeafShape(leaf.taskType, leaf.quality);
  const localX = leaf.kind === 'withered' ? -leaf.radius * 0.85 * shape.aspect
    : leafOutlinePoints(leaf.taskType, leaf.quality, leaf.radius)[32].x;
  return { x: leaf.center.x + localX * Math.cos(leaf.angle), y: leaf.center.y + localX * Math.sin(leaf.angle) };
}
type Bounds = { minX: number; minY: number; maxX: number; maxY: number };
type GrowthSegment = CubicSegment & { endWidth: number };

export function skiaSegmentControls(segment: TreeSegment): { control1: Point; control2: Point } {
  const cubic = segment as Partial<CubicSegment>;
  const dx = segment.x2 - segment.x1; const dy = segment.y2 - segment.y1;
  return { control1: cubic.control1 ?? { x: segment.x1 + dx * 0.05, y: segment.y1 + dy * 0.72 },
    control2: cubic.control2 ?? { x: segment.x1 + dx * 0.46, y: segment.y1 + dy * 0.93 } };
}

export function skiaRibbonNormals(segment: TreeSegment): { start: Point; end: Point } {
  const { control1, control2 } = skiaSegmentControls(segment);
  const normal = (x: number, y: number): Point => {
    const length = Math.hypot(x, y) || 1;
    return { x: -y / length, y: x / length };
  };
  return { start: normal(control1.x - segment.x1, control1.y - segment.y1),
    end: normal(segment.x2 - control2.x, segment.y2 - control2.y) };
}

export function skiaCubicPoint(segment: CubicSegment, t: number): Point {
  const u = 1 - t;
  return { x: u ** 3 * segment.x1 + 3 * u ** 2 * t * segment.control1.x + 3 * u * t ** 2 * segment.control2.x + t ** 3 * segment.x2,
    y: u ** 3 * segment.y1 + 3 * u ** 2 * t * segment.control1.y + 3 * u * t ** 2 * segment.control2.y + t ** 3 * segment.y2 };
}

export function fitSkiaScene(bounds: Bounds, width: number, height: number) {
  const sceneWidth = Math.max(1, bounds.maxX - bounds.minX);
  // A shared reference height keeps small growth stages visibly small.
  const sceneHeight = Math.max(900, bounds.maxY - bounds.minY);
  const scale = Math.min(Math.max(1, width - 12) / sceneWidth, Math.max(1, height - 12) / sceneHeight);
  return {
    scale,
    translateX: (width - sceneWidth * scale) / 2 - bounds.minX * scale,
    translateY: height - 6 - bounds.maxY * scale,
  };
}

function idHash(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

export function skiaSegmentPath(segment: TreeSegment): string {
  const { control1, control2 } = skiaSegmentControls(segment);
  return `M ${segment.x1} ${segment.y1} C ${control1.x} ${control1.y} ${control2.x} ${control2.y} ${segment.x2} ${segment.y2}`;
}

export function skiaLeafPath(leaf: SkiaSceneLeaf): string {
  const { center, radius, angle } = leaf;
  const ux = Math.cos(angle); const uy = Math.sin(angle);
  const nx = -uy; const ny = ux;
  const shape = getLeafShape(leaf.taskType, leaf.quality);
  const point = (forward: number, side: number) => `${center.x + radius * (ux * forward * 0.85 * shape.aspect + nx * side * 1.25 * shape.crossAspect)} ${center.y + radius * (uy * forward * 0.85 * shape.aspect + ny * side * 1.25 * shape.crossAspect)}`;
  if (leaf.kind === 'withered') {
    return `M ${point(-1, 0)} C ${point(-0.35, 0.58)} ${point(0.45, 0.64)} ${point(1, 0)} L ${point(0.38, -0.12)} L ${point(0.55, -0.38)} C ${point(0.1, -0.63)} ${point(-0.35, -0.58)} ${point(-1, 0)} Z`;
  }
  const points = leafOutlinePoints(leaf.taskType, leaf.quality, radius).map((local) => ({
    x: center.x + local.x * ux - local.y * uy, y: center.y + local.x * uy + local.y * ux,
  }));
  return smoothOutlinePath(points);
}

// This low-opacity lighting wash is derived solely from actual eligible
// leaves, is not interactive or data-bearing, and is absent on sparse trees.
function canopyGlow(leaves: SkiaSceneLeaf[], branches: TreeBranch[]) {
  return branches.flatMap((branch) => {
    const eligible = leaves.filter((leaf) => leaf.workItemId === branch.workItemId && leaf.placement === 'branch' && leaf.kind === 'valid');
    if (eligible.length < 3) return [];
    const left = Math.min(...eligible.map((leaf) => leaf.center.x - leaf.radius));
    const right = Math.max(...eligible.map((leaf) => leaf.center.x + leaf.radius));
    const top = Math.min(...eligible.map((leaf) => leaf.center.y - leaf.radius));
    const bottom = Math.max(...eligible.map((leaf) => leaf.center.y + leaf.radius));
    return [{ id: branch.workItemId, x: left, y: top, width: right - left, height: bottom - top }];
  });
}

/** Non-interactive pigment marks, bounded around actual nearby valid leaves. */
export function canopyPigment(leaves: SkiaSceneLeaf[]) {
  const valid = leaves.filter(leaf => leaf.kind === 'valid');
  const dense = valid.filter(leaf => valid.filter(other =>
    other.workItemId === leaf.workItemId && other.placement === leaf.placement &&
    Math.hypot(other.center.x - leaf.center.x, other.center.y - leaf.center.y) < 140
  ).length >= 3);
  return dense.flatMap(leaf => {
    const neighbors = dense.filter(other => other.id !== leaf.id && other.workItemId === leaf.workItemId &&
      other.placement === leaf.placement).sort((a, b) =>
      Math.hypot(a.center.x - leaf.center.x, a.center.y - leaf.center.y) -
      Math.hypot(b.center.x - leaf.center.x, b.center.y - leaf.center.y));
    const neighbor = neighbors[0];
    return Array.from({ length: 20 }, (_, index) => {
    const key = `${leaf.id}:pigment:${index}`;
    const phase = (noise(key) + 0.5) * Math.PI * 2;
    const reach = leaf.radius * (index < 4 ? 0.85 : 1.55);
    const size = leaf.radius * (index < 4 ? 1.4 : 0.14 + (noise(key + 'size') + 0.5) * 0.24);
    const along = index < 3 && neighbor ? (index + 1) / 4 : 0;
    const x = leaf.center.x + (neighbor ? (neighbor.center.x - leaf.center.x) * along : 0);
    const y = leaf.center.y + (neighbor ? (neighbor.center.y - leaf.center.y) * along : 0);
    const cx = x + Math.cos(phase) * reach;
    const cy = y + Math.sin(phase) * reach * 0.65;
    const points = Array.from({ length: 10 }, (_, pointIndex) => {
      const angle = pointIndex * Math.PI / 5;
      const variation = 0.65 + (noise(key + ':edge:' + pointIndex) + 0.5) * 0.55;
      return { x: cx + Math.cos(angle) * size * variation, y: cy + Math.sin(angle) * size * 0.65 * variation };
    });
    return {
      id: key,
      x: cx - size * 1.2,
      y: cy - size * 1.2,
      width: size * 2.4,
      height: size * 2.4,
      path: `M ${points.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L ')} Z`,
      layer: index < 4 ? 0 : cy < leaf.center.y - leaf.radius * 0.15 ? 2 : 1,
    };
    });
  });
}

function curve(start: Point, control1: Point, control2: Point, end: Point, width: number, endWidth: number): GrowthSegment {
  return { x1: start.x, y1: start.y, control1, control2, x2: end.x, y2: end.y, width, endWidth };
}

function tangent(segment: CubicSegment, t: number) {
  const u = 1 - t;
  const dx = u * u * (segment.control1.x - segment.x1) + 2 * t * u * (segment.control2.x - segment.control1.x) + t * t * (segment.x2 - segment.control2.x);
  const dy = u * u * (segment.control1.y - segment.y1) + 2 * t * u * (segment.control2.y - segment.control1.y) + t * t * (segment.y2 - segment.control2.y);
  return Math.atan2(dy, dx);
}

function step(point: Point, angle: number, distance: number): Point {
  return { x: point.x + Math.cos(angle) * distance, y: point.y + Math.sin(angle) * distance };
}

function noise(key: string) {
  const hash = idHash(key);
  const mixed = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 0xffffffff - 0.5;
}

function fork(parent: GrowthSegment, at: number, turn: number, length: number, bend: number, width: number, endWidth: number) {
  const start = skiaCubicPoint(parent, at);
  const heading = tangent(parent, at) + turn;
  const end = step(start, heading + bend * 0.45, length);
  return curve(start, step(start, heading, length * 0.42), step(end, heading + bend + Math.PI, length * 0.38), end, width, endWidth);
}

type Bough = GrowthSegment & { workItemId: string };
type Shoot = Bough & { placement: TreeLeaf['placement'] };

function leafPolygon(type: string | null, quality: number | null, radius: number, center: Point, angle: number): Point[] {
  const cos = Math.cos(angle); const sin = Math.sin(angle);
  return leafOutlinePoints(type, quality, radius).filter((_, index) => index % 4 === 0)
    .map(point => ({ x: center.x + point.x * cos - point.y * sin, y: center.y + point.x * sin + point.y * cos }));
}

function polygonsOverlap(a: Point[], b: Point[]): boolean {
  const side = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const inside = (p: Point, polygon: Point[]) => {
    let contained = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i]; const b = polygon[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) contained = !contained;
    }
    return contained;
  };
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    const p = a[i]; const q = a[(i + 1) % a.length]; const r = b[j]; const s = b[(j + 1) % b.length];
    if (side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0) return true;
  }
  return inside(a[0], b) || inside(b[0], a);
}

// Parametric presentation grammar. T → TT refines the trunk along one
// gesture. The axis continues from its last T; credit enables higher nodes.
// Four primary insertions alternate around a near-vertical central leader.
// Further work items grow from existing boughs, so no detached slot or
// repeated side-by-side trunk is needed even at the engine's branch cap.
function crownAxes(geometry: MonthlyTreeGeometry) {
  const level = geometry.levels;
  const evidence = geometry.leaves.length > 0 || geometry.branches.length > 0;
  const seed = geometry.scaffold.map(s => `${s.x2},${s.y2}`).join('/');
  const scale = evidence ? 0.18 + 0.17 * level : 0.13;
  const sway = 0.89 + 0.035 * level + noise(seed) * 0.12;
  // Coordinates in the 1000-unit sketch, relative to its root (320,950).
  const point = (x: number, y: number): Point => ({
    x: 500 + (x - 320) * scale * sway,
    y: 900 + (y - 950) * scale,
  });
  // A sapling needs a slender stem even when its streak contributes width.
  // Gradually restore the fuller adult proportions as credit adds levels.
  const girth = evidence
    ? (25 + level * 11 + geometry.trunkWidth * 0.8) * Math.min(1, 0.18 + level * 0.28)
    : 12;
  const hasLeader = evidence && level > 1;
  const trunkSpine = curve(point(320, 950), point(304, 760), point(338, 547), point(320, 370), girth, hasLeader ? girth * 0.52 : 2);
  const scaffold: TreeSegment[] = [];
  const steps = 2 ** (level - 1);
  for (let i = 0; i < steps; i++) {
    const a = skiaCubicPoint(trunkSpine, i / steps);
    const b = skiaCubicPoint(trunkSpine, (i + 1) / steps);
    scaffold.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, width: girth + (trunkSpine.endWidth - girth) * i / steps });
  }
  const leader = curve(point(320, 370), point(310, 303), point(348, 251), point(300, 200), trunkSpine.endWidth, 1.8);
  const growthScaffold: GrowthSegment[] = [];
  if (hasLeader) {
    growthScaffold.push(leader);
    for (let i = 2; i < level; i++) {
      const at = [0.40, 0.72, 1][i - 2];
      growthScaffold.push(fork(leader, at, [-0.56, 0.64, -0.32][i - 2], (70 + 8 * i) * scale, -0.35, 3.5, 0.55));
    }
  }
  const primary = [
    { at: 0.30, c1: [232, 720], c2: [106, 620], tip: [95, 465], width: 0.50 },
    { at: 0.57, c1: [383, 540], c2: [535, 480], tip: [620, 420], width: 0.38 },
    { at: 0.25, c1: [250, 340], c2: [150, 270], tip: [155, 165], width: 0.24 },
    { at: 0.70, c1: [385, 240], c2: [465, 150], tip: [490, 75], width: 0.18 },
  ];
  const branches: Bough[] = [];
  // The engine already orders branches by work-item ID. Keep that order so
  // adding a session to an existing item cannot swap entire boughs.
  geometry.branches.forEach((source, i) => {
    const key = `${source.workItemId}:${source.x2}:${source.y2}`;
    let segment: GrowthSegment;
    if (level === 1 && i < primary.length) {
      // A young tree has short, upright shoots. Its branch still represents
      // a real work item, and the seed selects slight variation in the fork.
      const at = geometry.branches.length === 1 ? 0.90 : 0.52 + i * 0.10;
      const side = i % 2 === 0 ? -1 : 1;
      segment = fork(trunkSpine, at, side * (0.55 + noise(key) * 0.18),
        105 * scale, -side * 0.18, girth * 0.32, 2.0);
    } else if (i < primary.length) {
      const pose = primary[i];
      const parent = i < 2 || !hasLeader ? trunkSpine : leader;
      const t = i >= 2 && !hasLeader ? 0.90 + (i - 2) * 0.09 : pose.at;
      const base = skiaCubicPoint(parent, t + noise(key + 'fork') * 0.024);
      const jitter = (p: number[], factor: number) => point(p[0] + noise(key + 'x') * factor, p[1] + noise(key + 'y') * factor);
      const c1 = jitter(pose.c1, 20);
      const c2 = jitter(pose.c2, 36);
      const tip = jitter(pose.tip, 54);
      // Select a place for the real bough by considering previously grown
      // boughs. Candidate directions stay in their intended crown sector,
      // but the endpoint and intermediate curve can move into free space.
      // Selection depends on stable work-item geometry, not leaf count.
      let bestScore = Infinity;
      let best = curve(base, c1, c2, tip, girth * pose.width, 2.7);
      for (const [dx, dy] of [[0, 0], [-70, 0], [70, 0], [0, -70], [0, 70], [-50, -45], [50, -45]]) {
        const displacedTip = { x: tip.x + dx * scale, y: tip.y + dy * scale };
        // Keep the bough on its side of the trunk and above its insertion.
        if ((tip.x - base.x) * (displacedTip.x - base.x) <= 0 || displacedTip.y >= base.y - 20 * scale) continue;
        const displacedControl = { x: c2.x + dx * scale * 0.65, y: c2.y + dy * scale * 0.65 };
        const candidate = curve(base, c1, displacedControl, displacedTip, girth * pose.width, 2.7);
        let score = Math.hypot(dx, dy) * 0.08;
        for (const other of branches) {
          for (const t of [0.6, 0.85, 1]) {
            const p = skiaCubicPoint(candidate, t);
            for (const u of [0.6, 0.85, 1]) {
              const q = skiaCubicPoint(other, u);
              const shortfall = Math.max(0, 105 * scale - Math.hypot(p.x - q.x, p.y - q.y));
              score += shortfall * shortfall;
            }
          }
        }
        if (score < bestScore) { best = candidate; bestScore = score; }
      }
      segment = best;
    } else {
      const rank = i - primary.length;
      const parent = branches[Math.floor(rank / 2)];
      const at = (rank % 2 ? 0.70 : 0.46) + noise(key) * 0.08;
      const distance = Math.hypot(parent.x2 - parent.x1, parent.y2 - parent.y1);
      segment = fork(parent, at, (rank % 2 ? 1 : -1) * (0.67 + noise(key + 'angle') * 0.25),
        Math.max(23, distance * 0.44), noise(key + 'bend') * 0.9, Math.max(2.4, parent.width * 0.43), 1.1);
    }
    branches.push({ ...segment, workItemId: source.workItemId });
  });
  return { trunkSpine, scaffold, growthScaffold, branches, scale, point };
}

function leafOnShoot(leaf: TreeLeaf, segment: Shoot, at: number, side: number, type: string | null, score: number | null | undefined,
  density: number, placed: SkiaSceneLeaf[]) {
  const key = `${leaf.sessionId}:${leaf.x}:${leaf.y}`;
  const quality = leaf.kind !== 'valid' ? null : score === undefined ? Math.max(0, Math.min(1, (leaf.size - 8) / 10))
    : score !== null && Number.isFinite(score) && score >= 0 && score <= 1 ? score : null;
  const radius = (quality === null ? 15.5 : 15.5 + 12.8 * quality) * density;
  const anchor = skiaCubicPoint(segment, at);
  const shape = getLeafShape(type, quality);
  const baseOffset = leaf.kind === 'withered' ? radius * 0.85 * shape.aspect : -leafOutlinePoints(type, quality, radius)[32].x;
  const heading = tangent(segment, at);
  const spread = (at === 1 ? 0.30 : 0.98) + noise(key + 'opening') * 0.36;
  const petiole = 4.5 + (noise(key + 'stem') + 0.5) * 5.5;
  const candidates = [side * spread, side * (spread + 0.4), side * (spread - 0.38), -side * spread,
    side * (spread + 0.85), side * (spread - 0.75), -side * (spread + 0.4), -side * (spread - 0.38)];
  const nearby = placed.map(other => ({ leaf: other, polygon: leafPolygon(other.taskType, other.quality, other.radius, other.center, other.angle) }));
  let bestCost = Infinity;
  let angle = heading;
  let center = anchor;
  for (const [index, opening] of candidates.entries()) {
    const direction = heading + opening;
    const droop = leaf.kind === 'withered' ? 1.05 : 0.40 + noise(key + 'weight') * 0.23;
    const axis = Math.atan2(Math.sin(direction) + droop, Math.cos(direction));
    const seat = step(anchor, direction, petiole);
    const position = step(seat, axis, baseOffset);
    const polygon = leafPolygon(type, quality, radius, position, axis);
    const crowding = nearby.reduce((sum, other) => {
      const clearance = (radius + other.leaf.radius) * 1.12;
      const distance = Math.hypot(other.leaf.center.x - position.x, other.leaf.center.y - position.y);
      const shortfall = Math.max(0, clearance - distance);
      const overlaps = distance < clearance * 2 && polygonsOverlap(polygon, other.polygon);
      return sum + 8 * shortfall * shortfall + (overlaps ? 2500 : 0);
    }, 0);
    const cost = crowding + [0, 2, 3, 25, 7, 7, 27, 28][index];
    if (cost < bestCost) { bestCost = cost; center = position; angle = axis; }
  }
  return {
    id: leaf.sessionId, workItemId: leaf.workItemId, quality, taskType: type,
    spriteVariant: quality !== null && isYoungLeaf(quality) ? 3 : idHash(key + 'skin') % 3,
    center, anchor, angle, radius, placement: leaf.placement, kind: leaf.kind, opacity: leaf.opacity,
  };
}

export function makeSkiaScene(geometry: MonthlyTreeGeometry, sessionTypes: ReadonlyMap<string, string | null> = new Map(), sessionQualities: ReadonlyMap<string, number | null> = new Map()) {
  const { trunkSpine, scaffold, growthScaffold, branches, scale, point } = crownAxes(geometry);
  const shoots: Shoot[] = [];
  const placed: SkiaSceneLeaf[] = [];
  const density = 1 - 0.10 * Math.max(0, Math.min(1, (geometry.leaves.length - 8) / 30));
  type CrownLobe = { center: Point; rx: number; ry: number };
  const wood: { point: Point; radius: number; segment: GrowthSegment }[] = [];
  function occupy(segment: GrowthSegment) {
    const count = Math.max(3, Math.ceil(Math.hypot(segment.x2 - segment.x1, segment.y2 - segment.y1) / 24));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      wood.push({ point: skiaCubicPoint(segment, t), radius: (segment.width + (segment.endWidth - segment.width) * t) / 2, segment });
    }
  }
  [trunkSpine, ...growthScaffold, ...branches].forEach(occupy);
  function clearanceCost(candidate: GrowthSegment, parent: GrowthSegment, lobe: CrownLobe) {
    let cost = 0;
    for (const t of [0.36, 0.70, 1]) {
      const p = skiaCubicPoint(candidate, t);
      const edge = ((p.x - lobe.center.x) / lobe.rx) ** 2 + ((p.y - lobe.center.y) / lobe.ry) ** 2;
      cost += Math.max(0, edge - 1) ** 2 * 85;
      for (const obstacle of wood) {
        if (obstacle.segment.x1 === parent.x1 && obstacle.segment.y1 === parent.y1 &&
          obstacle.segment.x2 === parent.x2 && obstacle.segment.y2 === parent.y2) continue;
        const clearance = obstacle.radius + (t === 1 ? 27 : 11) * scale;
        const distance = Math.hypot(p.x - obstacle.point.x, p.y - obstacle.point.y);
        cost += Math.max(0, clearance - distance) ** 2 * 0.36;
      }
      for (const leaf of placed) {
        const gap = leaf.radius + (t === 1 ? 30 : 8) * scale;
        cost += Math.max(0, gap - Math.hypot(p.x - leaf.center.x, p.y - leaf.center.y)) ** 2;
      }
    }
    return cost;
  }
  // X(n) → F[+X(a)]F[-X(b)]…X(c). A fork ends on an alternate
  // bud or a terminal bud. Only terminal shoots open real session leaves;
  // a busy work item adds another branching order instead of lengthening
  // an unbranched row of leaves.
  function grow(parent: Shoot, members: TreeLeaf[], depth: number, lobe: CrownLobe) {
    if (!members.length) return;
    const key = `${parent.workItemId}:${parent.x1}:${parent.y2}`;
    const length = Math.hypot(parent.x2 - parent.x1, parent.y2 - parent.y1);
    if (depth > 0 && members.length <= 2) {
      for (const [index, member] of members.entries()) {
        const at = index === members.length - 1 ? 1 : Math.max(0.22, 1 - (members.length - 1 - index) * Math.min(0.37, 28 / length));
        const side = (index + (idHash(key) & 1)) % 2 === 0 ? -1 : 1;
        placed.push(leafOnShoot(member, parent, at, side, sessionTypes.get(member.sessionId) ?? null, sessionQualities.get(member.sessionId), density, placed));
      }
      return;
    }
    const count = members.length === 1 ? 1 : Math.min(3, Math.max(2, Math.ceil(members.length / 3)));
    for (let i = 0; i < count; i++) {
      const terminal = i === count - 1;
      const jitter = noise(key + i);
      const at = terminal ? 1 : 0.58 + 0.40 * i / (count - 1) + jitter * 0.06;
      const side = i % 2 === 0 ? -1 : 1;
      const turn = terminal ? jitter * 0.55 : side * (0.73 + noise(key + i + 'turn') * 0.46);
      const extent = Math.max(14, Math.min(145 * scale, length * (terminal ? 0.52 : 0.58))) * (1 + jitter * 0.32);
      const width = terminal ? parent.endWidth : Math.max(1.6, Math.min(7.8, (parent.width + (parent.endWidth - parent.width) * at) * 0.48));
      const bend = side * 0.44 + noise(key + i + 'bend') * 0.66;
      const candidate = (offset: number, reach: number) => fork(parent, at, turn + offset, extent * reach, bend, width, Math.min(1.2, width * 0.52));
      let axis = candidate(0, 1);
      let best = clearanceCost(axis, parent, lobe);
      // A short list preserves the insertion angle and local growth habit.
      // Score the proposed wood itself, including occupied space at the tip,
      // before a session gets a petiole and a blade.
      for (const [offset, reach] of [[0.33, 1], [-0.33, 1], [0.56, 0.80], [-0.56, 0.80], [0.16, 1.24], [-0.16, 1.24]]) {
        const alternative = candidate(offset, reach);
        const value = clearanceCost(alternative, parent, lobe) + 12 * (Math.abs(offset) + Math.abs(1 - reach));
        if (value < best) { best = value; axis = alternative; }
      }
      const shoot: Shoot = { ...axis, placement: parent.placement, workItemId: parent.workItemId };
      shoots.push(shoot);
      occupy(shoot);
      grow(shoot, members.slice(Math.floor(i * members.length / count), Math.floor((i + 1) * members.length / count)), depth + 1, lobe);
    }
  }
  const membersBy = (placement: TreeLeaf['placement']) => {
    const result = new Map<string, TreeLeaf[]>();
    for (const leaf of geometry.leaves.filter(item => item.placement === placement)) {
      const members = result.get(leaf.workItemId);
      if (members) members.push(leaf);
      else result.set(leaf.workItemId, [leaf]);
    }
    return result;
  };
  const closed = membersBy('branch');
  for (const branch of branches) {
    // The leaf-bearing crown follows the chosen bough rather than a fixed
    // rectangle. Only real sessions grow shoots inside this local envelope.
    const lobe = { center: skiaCubicPoint(branch, 0.9), rx: 145 * scale, ry: 135 * scale };
    grow({ ...branch, placement: 'branch' }, closed.get(branch.workItemId) ?? [], 0, lobe);
  }

  const waiting = [...membersBy('pending')].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const waitingGroups = waiting.map(([id, members], i) => {
    const fraction = (i + 0.5) / waiting.length;
    const hue = noise(id + members[0].x);
    const start = skiaCubicPoint(trunkSpine, 0.46 + 0.54 * fraction);
    // Give waiting groups their own growing space on alternate sides of the trunk.
    const proposedTip = point(35 + 570 * fraction + hue * 22, 465 - 145 * fraction + hue * 34);
    const offsets = [[0, 0], [-80, 0], [80, 0], [0, -70], [0, 70], [-55, -55], [55, -55]];
    const groupStart = placed.length; const shootStart = shoots.length; const woodStart = wood.length;
    const growAt = (offset: number[]) => {
      const tip = { x: proposedTip.x + offset[0] * scale, y: Math.min(proposedTip.y + offset[1] * scale, start.y - 70) };
      const support = curve(start,
        { x: start.x + (tip.x - start.x) * 0.34, y: start.y - 48 * scale },
        { x: tip.x + (0.5 - fraction) * 100 * scale, y: tip.y + 66 * scale }, tip, 4, 1.8);
      occupy(support);
      grow({ ...support, placement: 'pending', workItemId: id }, members, 0, { center: tip, rx: 123 * scale, ry: 123 * scale });
      return { support, tip };
    };
    let bestOffset = offsets[0]; let bestScore = Infinity;
    for (const offset of offsets) {
      growAt(offset);
      let score = Math.hypot(offset[0], offset[1]) * 0.01;
      for (const leaf of placed.slice(groupStart)) {
        for (const other of placed.slice(0, groupStart)) {
          const distance = Math.hypot(leaf.center.x - other.center.x, leaf.center.y - other.center.y);
          const clearance = (leaf.radius + other.radius) * 0.7;
          if (distance < clearance) score += 1000 + (clearance - distance) ** 2;
        }
      }
      if (score < bestScore) { bestScore = score; bestOffset = offset; }
      placed.length = groupStart; shoots.length = shootStart; wood.length = woodStart;
    }
    const { support, tip } = growAt(bestOffset);
    const leaves = placed.slice(groupStart);
    return { id, support, marker: skiaCubicPoint(support, 0.40), connector: { start, end: tip },
      minX: Math.min(...leaves.map(l => l.center.x - l.radius * 1.6)),
      maxX: Math.max(...leaves.map(l => l.center.x + l.radius * 1.6)),
      y: Math.max(...leaves.map(l => l.center.y + l.radius * 1.8)) + 12 };
  });
  const byId = new Map(placed.map(l => [l.id, l]));
  const leaves = geometry.leaves.map(l => byId.get(l.sessionId)!);
  const pigment = canopyPigment(leaves);
  const bounds: Bounds = { minX: trunkSpine.x1 - trunkSpine.width * 1.30, maxX: trunkSpine.x1 + trunkSpine.width * 1.30,
    minY: trunkSpine.y1 - 420, maxY: trunkSpine.y1 + Math.max(22, trunkSpine.width * 0.25) };
  const include = (p: Point, padding = 0) => {
    bounds.minX = Math.min(bounds.minX, p.x - padding); bounds.maxX = Math.max(bounds.maxX, p.x + padding);
    bounds.minY = Math.min(bounds.minY, p.y - padding); bounds.maxY = Math.max(bounds.maxY, p.y + padding);
  };
  for (const segment of [trunkSpine, ...growthScaffold, ...branches, ...shoots, ...waitingGroups.map(g => g.support)]) {
    for (let i = 0; i <= 30; i++) include(skiaCubicPoint(segment, i / 30), (segment.width + (segment.endWidth - segment.width) * i / 30) / 2);
  }
  for (const group of waitingGroups) include(group.marker, 12);
  for (const mark of pigment) {
    include({ x: mark.x, y: mark.y });
    include({ x: mark.x + mark.width, y: mark.y + mark.height });
  }
  for (const leaf of leaves) {
    const shape = getLeafShape(leaf.taskType, leaf.quality);
    if (leaf.kind === 'withered') include(leaf.center, leaf.radius * 1.55 * Math.max(shape.aspect, shape.crossAspect));
    else for (const p of leafOutlinePoints(leaf.taskType, leaf.quality, leaf.radius)) {
      include({ x: leaf.center.x + p.x * Math.cos(leaf.angle) - p.y * Math.sin(leaf.angle),
        y: leaf.center.y + p.x * Math.sin(leaf.angle) + p.y * Math.cos(leaf.angle) });
    }
  }
  const canopies = canopyGlow(leaves, branches);
  const margin = 15;
  bounds.minX -= margin; bounds.maxX += margin; bounds.minY -= margin; bounds.maxY += margin;
  return { scaffold, trunkSpine, growthScaffold, visibleGrowthScaffold: growthScaffold, branches, shoots, pigment,
    pendingStem: waitingGroups[0]?.support ?? null, leaves, waitingGroups, canopies, bounds };
}
