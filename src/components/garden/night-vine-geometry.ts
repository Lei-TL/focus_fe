import type { MonthlyTreeGeometry, TreeLeaf } from '@/domain/monthly-tree-engine';
import { nightLeafSprite } from './night-assets';
import { getTypeLeafStyle } from './skia-leaf-styles';
import { buildVineGraph, gardenVineHeight, vineHash, vinePoint, type VineGraph, type VinePoint } from './vine-lsystem';
import type { VineIdentity } from './vine-tree-scene';

type Point = VinePoint;
type Edge = VineGraph['axis'][number];
type Mode = 'focus' | 'garden';
type Blade = { base: Point; angle: number; side: number; length: number; width: number };
export type NightVine = ReturnType<typeof makeNightVine>;
export type NightLeaf = NightVine['leaves'][number];

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const sideOf = (edge: Edge) => edge.end.x < edge.start.x ? -1 : 1;

export function petioleCurve(start: Point, end: Point) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const lift = Math.min(13, Math.hypot(dx, dy) * 0.36);
  const control = { x: start.x + dx * 0.18, y: start.y + Math.min(0, dy * 0.32) - lift };
  const control2 = { x: end.x - dx * 0.40, y: end.y - lift * 0.56 };
  return { start, control, control2, end };
}

type Attachment = { start: Point; base: Point; parentId: string; t: number };

function petiolePoints(start: Point, end: Point) {
  const curve = { id: 'petiole', ...petioleCurve(start, end) };
  return Array.from({ length: 7 }, (_, i) => vinePoint(curve, i / 6));
}

function intersects(left: Point[], right: Point[]) {
  const turn = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 1; i < left.length; i++) for (let j = 1; j < right.length; j++) {
    const a = left[i - 1], b = left[i], c = right[j - 1], d = right[j];
    if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true;
  }
  return false;
}

// Each shoot keeps exactly the slots produced by the grammar. Uncross nearby
// stems by exchanging their attachment slots, never the blades or sessions.
function untangle(leaves: Attachment[]) {
  const paths = leaves.map(({ start, base }) => petiolePoints(start, base));
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < leaves.length; i++) for (let j = 0; j < i; j++) {
      const a = leaves[i], b = leaves[j];
      if (a.parentId !== b.parentId || !intersects(paths[i], paths[j])) continue;
      const nextA = petiolePoints(b.start, a.base), nextB = petiolePoints(a.start, b.base);
      if (intersects(nextA, nextB)) continue;
      [a.start, b.start] = [b.start, a.start];
      [a.t, b.t] = [b.t, a.t];
      paths[i] = nextA;
      paths[j] = nextB;
    }
  }
}

// The soil is the origin. Project each forward step onto a helix, transforming
// its endpoint tangents too, so contiguous cubics meet without a kink.
function wrapAxis(graph: VineGraph, level: number, seed: string) {
  const root = graph.axis[0].start;
  const phase = 0.32 + 0.52 * vineHash(seed + ':turn');
  const rise = level === 1 ? 1.04 : 0.96;
  function project(node: Point, handle = node): Point {
    const y = (node.y - root.y) * rise;
    const dy = (handle.y - node.y) * rise;
    const dx = handle.x - root.x;
    if (level < 3) return { x: dx * 0.47, y: y + dy };
    // Long, open turns at the base tighten where the shoot climbs. Project
    // the tangent through the same varying pitch and radius as its anchor.
    const h = -y;
    const wave = h / 37 + phase;
    const angle = phase + h / 20 + 0.42 * Math.sin(wave);
    const radius = 17 + 3.4 * Math.sin(h / 46 + phase);
    const pitch = 1 / 20 + 0.42 * Math.cos(wave) / 37;
    const slope = radius * Math.sin(angle) * pitch - 3.4 / 46 * Math.cos(h / 46 + phase) * Math.cos(angle);
    const turn = -radius * Math.cos(angle) - slope * dy;
    return { x: turn + 0.12 * (dx + 0.18 * (y + dy)), y: y + dy };
  }
  return graph.axis.map(({ id, start, control, control2, end }) => ({
    id, start: project(start), control: project(start, control),
    control2: project(end, control2), end: project(end),
  }));
}

function shootGroups(geometry: MonthlyTreeGeometry, compact: boolean) {
  const groups = new Map<string, { id: string; workItemId: string; pending: boolean; leafIds: string[] }>();
  const members = new Map<string, string[]>();
  function ensure(workItemId: string, pending: boolean) {
    const id = JSON.stringify([workItemId, pending]);
    if (!groups.has(id)) groups.set(id, { id, workItemId, pending, leafIds: [] });
    return groups.get(id)!;
  }
  for (const branch of geometry.branches) ensure(branch.workItemId, false);
  for (const leaf of geometry.leaves) {
    const group = ensure(leaf.workItemId, leaf.placement === 'pending');
    const bucket = compact ? JSON.stringify([group.id, leaf.kind]) : leaf.sessionId;
    if (!members.has(bucket)) {
      group.leafIds.push(leaf.sessionId);
      members.set(bucket, []);
    }
    members.get(bucket)!.push(leaf.sessionId);
  }
  return {
    groups: [...groups.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    memberIds: new Map([...members.values()].map(ids => [ids[0], ids])),
  };
}

export function bladeFootprint({ base, angle, side, length, width }: Blade) {
  return [0.32, 0.65].map(t => ({
    x: base.x + side * length * t * Math.cos(angle),
    y: base.y + length * t * Math.sin(angle),
    r: width * (t < 0.5 ? 0.50 : 0.33),
  }));
}

// A blade's broad shoulder lies a little before the midpoint. Give larger
// leaves first choice, then let smaller ones fill gaps on the same shoot.
function placeBlade(placed: Blade[], start: Point, side: number, length: number, width: number,
                    tilt: number, height: number): Blade {
  const small = height < 60;
  const spread = Math.min(1, height / 180);
  const radius = width * 0.52;
  // Approximate each blade by two discs along the vein. Avoid stacking slim
  // blades tip-to-base, which a single centre distance cannot detect.
  const occupied = placed.map(blade => bladeFootprint(blade));
  const mature = height >= gardenVineHeight(4);
  const hRatio = clamp(-start.y / Math.max(1, height), 0, 1);
  // Taper the crown into a natural teardrop/pyramid silhouette instead of a
  // flat vertical wall: narrower near the pot, fullest in mid-canopy, tapering at the tip.
  const crownTaper = mature
    ? (hRatio < 0.35 ? 0.80 + (hRatio / 0.35) * 0.24 : 1.04 - ((hRatio - 0.35) / 0.65) * 0.46)
    : 1;
  const baseExtent = mature ? (side > 0 ? 105 : 123) : (side > 0 ? 116 : 137);
  const extent = Math.max(38, baseExtent * crownTaper);
  const reaches = mature ? [11, 19, 28, 40, 52, 68, 85] : [18, 29, 44, 63, 82, 105];
  const clearance = mature ? 6 : 3;
  let best = { base: start, angle: tilt, side, length, width };
  let cost = Infinity;
  for (const angle of [tilt, tilt - 0.36, tilt + 0.34, tilt - 0.58, tilt + 0.54]) {
    const dx = length * Math.cos(angle);
    const dy = length * Math.sin(angle);
    const right = Math.max(dx, dx * 0.44 + radius * Math.abs(Math.sin(angle)));
    const bottom = Math.max(dy, dy * 0.44 + radius * Math.cos(angle));
    // The rounded shoulder extends behind the petiole as the blade tilts.
    // Leave room for both the fixed stake and the lateral wind displacement.
    const inner = height < gardenVineHeight(3) ? 0
      : 11 + Math.hypot(0.12 * dx, 0.44 * width * Math.sin(angle));
    for (const reach of reaches) {
      const x = side * Math.min(Math.max(inner, reach * spread + 3), Math.max(inner, extent - right));
      for (const offset of [-10, -23, -39, -58, 4, 21, 39, -77]) {
        const y = clamp(start.y + offset * spread, -height + radius * 0.86, -bottom - (mature ? 24 : 8));
        const cy = y + dy * 0.44;
        let penalty = Math.hypot(x - start.x, y - start.y) + Math.abs(tilt - angle) * 24;
        if (mature) {
          // Let the folded blades tuck in beside the stem, while the broad
          // shoulders fan out. Avoid very long horizontal petioles.
          penalty += Math.max(0, radius * 1.5 - Math.abs(x)) * 2.4;
          penalty += Math.max(0, Math.abs(x - start.x) - 45) * 2;
          penalty += Math.max(0, Math.abs(cy - start.y) - 30) * 1.5;
        }
        if (y > start.y) penalty += (y - start.y) * 0.8;
        if (side * (x - start.x) < 4) penalty += 24;
        if (angle < 0 && !small && hRatio < 0.72) penalty += 10;
        // Reserve the growing tip in both views, even when the timer is hidden.
        if (side > 0 && !small && cy < -height + 36 + radius) penalty += 125;
        if (penalty >= cost) continue;
        const footprint = bladeFootprint({ base: { x, y }, side, angle, length, width });
        for (const other of occupied) {
          for (const a of footprint) for (const b of other) {
            const dx = a.x - b.x, dy = a.y - b.y;
            const min = a.r + b.r + clearance;
            const distance2 = dx * dx + dy * dy;
            if (distance2 < min * min) penalty += 1.8 * (min - Math.sqrt(distance2)) ** 2;
          }
          if (penalty >= cost) break;
        }
        if (penalty < cost) {
          best = { base: { x, y }, angle, side, length, width };
          cost = penalty;
        }
      }
    }
  }
  return best;
}

function storedQuality(leaf: TreeLeaf, score: number | null | undefined) {
  return leaf.kind === 'valid' && score != null && Number.isFinite(score) && score >= 0 && score <= 1 ? score : null;
}

export function makeNightVine(geometry: MonthlyTreeGeometry, identity: VineIdentity,
                              types?: ReadonlyMap<string, string | null>,
                              qualities?: ReadonlyMap<string, number | null>, groupedLeaves = false) {
  const level = clamp(geometry.levels, 1, 5);
  const height = gardenVineHeight(level);
  const key = JSON.stringify([identity.seed, identity.month, identity.rulesVersion]);
  const compact = groupedLeaves || (level === 1 && geometry.leaves.length > 12);
  const { groups, memberIds } = shootGroups(geometry, compact);
  const graph = buildVineGraph(level, key, groups, { gardenLayout: true });
  const axis = wrapAxis(graph, level, key);
  const tip = axis.at(-1)!.end;
  const terminal = level >= 4 ? graph.leaves.at(-1) : undefined;
  const byId = new Map(geometry.leaves.map(leaf => [leaf.sessionId, leaf]));
  const shoots = graph.shoots.map(edge => {
    const parent = axis.find(step => step.id === edge.parentId)!;
    const start = vinePoint(parent, edge.parentT);
    const terminalShoot = terminal?.parentId === edge.id;
    const reach = level < 4
      ? (edge.end.x - edge.start.x) * (level === 2 ? 0.31 : 0.37)
      : sideOf(edge) * (terminalShoot ? 24 : 18 + Math.abs(edge.end.x - edge.start.x) * 0.30) - start.x;
    const rise = terminalShoot
      ? start.y - tip.y - 5
      : Math.min((edge.start.y - edge.end.y) * (level === 2 ? 1.15 : 0.85), start.y - tip.y);
    const end = { x: start.x + reach, y: start.y - rise };
    return {
      ...edge, start, end,
      control: { x: start.x + reach * 0.6, y: start.y - rise * 0.21 },
      control2: { x: end.x - reach * 0.32, y: end.y + rise * 0.58 },
    };
  });
  const shootById = new Map(shoots.map(item => [item.id, item]));
  const placed: Blade[] = [];
  // Scale leaf size progressively across all 5 levels while keeping negative space
  // in crowded mature crowns via selective hero/baby size variation rather than shrinking all leaves.
  const density = Math.min(1, Math.sqrt((level * 5 + 3) / Math.max(1, graph.leaves.length)));
  const crowding = level >= 4 ? clamp((graph.leaves.length - 12) / 18, 0, 1) : 0;
  const maturity = [0.44, 0.62, 0.80, 0.94, 1.04][level - 1];
  const blades = graph.leaves.map(node => {
    const source = byId.get(node.id)!;
    const quality = storedQuality(source, qualities?.get(node.id));
    const taskType = types?.get(node.id) ?? null;
    const sprite = nightLeafSprite(quality, taskType, Math.floor(vineHash(node.id) * 2));
    const aspect = getTypeLeafStyle(taskType).aspect;
    const score = quality ?? 0.35;
    const shoot = shootById.get(node.parentId)!;
    const attach = vinePoint(shoot, node.t);
    const hRatio = clamp(-attach.y / Math.max(1, height), 0, 1);
    const organicVar = 0.82 + 0.36 * vineHash(key + node.id + ':size');
    // Lower/mid hero blades grow lush; upper tip blades stay smaller & younger.
    const heightScale = level >= 3 ? 1.10 - 0.32 * hRatio : 1;
    const crowdScale = 1 - crowding * (0.14 + 0.32 * hRatio) * (1 - score * 0.6);
    const length = (30 + 52 * score) * maturity * density * organicVar * heightScale * crowdScale;
    const width = length * sprite.height / (sprite.tipX - sprite.baseX) * 0.83 / Math.sqrt(aspect);
    return { ...node, taskType, quality, sprite, length, width, source };
  });
  // Reserve roughly half of the crown's 228-unit span for negative space.
  // Only crowded months with many broad, high-scoring blades hit this budget.
  const area = blades.reduce((sum, leaf) => sum + leaf.length * leaf.width, 0);
  const fit = level >= 3 && area > 114 * height ? Math.sqrt(114 * height / area) : 1;
  blades.sort((a, b) => Number(b.id === terminal?.id) - Number(a.id === terminal?.id) || b.length - a.length);
  const leaves = blades.map(node => {
    const { id, parentId, t, source, taskType, quality, sprite } = node;
    const length = node.length * fit, width = node.width * fit;
    const shoot = shoots.find(item => item.id === parentId)!;
    const start = vinePoint(shoot, t);
    const paired = shoots.length === 1 || level === 1;
    const side = paired ? (placed.length % 2 ? 1 : -1) : sideOf(shoot);
    const tilt = source.kind === 'withered' ? 1.25 : level === 1 ? (side > 0 ? -0.55 : -0.25)
      : level >= 4 ? 0.05 + 0.63 * (quality ?? 0.32) + 0.37 * vineHash(key + id + ':tilt')
      : 0.24 + 0.38 * (quality ?? 0.32) + 0.29 * vineHash(key + id + ':tilt');
    // On the last rear turn a slightly raised terminal blade clears the
    // stake. The stem tip remains fixed for the temporary growth marker.
    const blade = id === terminal?.id
      ? { base: tip, side: tip.x >= 0 ? 1 : -1, angle: tip.x < 0 ? -0.14 : Math.max(0.48, tilt), length, width }
      : placeBlade(placed, start, side, length, width, tilt, height);
    placed.push(blade);
    return {
      ...blade, id, parentId, t, start, sprite, quality, taskType, memberIds: memberIds.get(id)!,
      workItemId: source.workItemId, kind: source.kind, opacity: source.opacity, placement: source.placement,
    };
  });
  if (terminal) untangle(leaves.slice(1));
  const stemWidth = level < 3 ? geometry.trunkWidth * 0.22 : geometry.trunkWidth * 0.32 + (level - 3) * 1.85;
  return { axis, shoots, leaves, height, stake: level >= 3, stemWidth };
}

export function temporaryLeaf(tree: NightVine, mode: Mode, progress?: number) {
  if (mode !== 'focus' || progress === undefined || !Number.isFinite(progress)) return null;
  const start = tree.axis.at(-1)!.end;
  const size = Math.min(1, 0.55 + tree.height / 360);
  const length = (14 + 26 * clamp(progress, 0, 1)) * size;
  const base = { x: Math.max(20 * size, start.x + 18 * size), y: start.y - 12 * size };
  return { start, base, length, tip: { x: base.x + length * 0.8, y: base.y - length * 0.6 } };
}

export function nightViewport(tree: NightVine, mode: Mode, width: number, height: number) {
  // Garden has a fixed desk, soil line and pot for all five monthly stages.
  // Focus tracks the top of the same stem, keeping the temporary leaf in view.
  if (mode === 'garden') {
    const full = Math.min(width / 311, 0.575 * height / gardenVineHeight(5));
    // Give the first shoot a closer view without moving the pot. Allow for
    // a wind margin and wide outliers on either side of the growing tip.
    let scale = full;
    if (!tree.stake) {
      const reach = Math.max(1, ...tree.leaves.map(leaf => Math.abs(leaf.base.x) + leaf.length));
      const zoom = tree.height <= gardenVineHeight(1) ? 1.08 : 1.04;
      scale = Math.max(full, Math.min(full * zoom, width * 0.406 / reach));
    }
    return { rootX: width * 0.554, rootY: height * 0.708, scale, potWidth: Math.min(width * 0.40, height * 0.232) };
  }
  const scale = Math.min(width / (tree.stake ? 251 : 175), height / (tree.height * 0.44 + 42));
  const top = tree.stake ? height * 0.078 : height * 0.29;
  // Reserve the fully-grown tip from the start of the session. The camera
  // must not pan on clock ticks; the extra pixels accommodate wind and stroke.
  const tip = temporaryLeaf(tree, 'focus', 1)!.tip;
  const rootY = Math.max(top + tree.height * scale, 16 - tip.y * scale);
  return { rootX: width * 0.56, rootY, scale, potWidth: scale * 126 };
}
