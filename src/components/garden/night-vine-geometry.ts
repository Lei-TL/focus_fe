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
    const angle = phase - y / 20;
    const turn = -15 * (Math.cos(angle) + Math.sin(angle) * dy / 20);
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

function bladeFootprint({ base, angle, side, length, width }: Blade) {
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
  const extent = side > 0 ? 116 : 137;
  let best = { base: start, angle: tilt, side, length, width };
  let cost = Infinity;
  for (const angle of [tilt, tilt - 0.30, tilt + 0.31, tilt - 0.52]) {
    const dx = length * Math.cos(angle);
    const dy = length * Math.sin(angle);
    const right = Math.max(dx, dx * 0.44 + radius * Math.abs(Math.sin(angle)));
    const bottom = Math.max(dy, dy * 0.44 + radius * Math.cos(angle));
    for (const reach of [18, 29, 44, 63, 82, 105]) {
      const x = side * Math.min(reach * spread + 3, extent - right);
      for (const offset of [-10, -23, -39, -58, 4, 21, 39, -77]) {
        const y = clamp(start.y + offset * spread, -height + radius * 0.86, -bottom - 8);
        const cy = y + dy * 0.44;
        let penalty = Math.hypot(x - start.x, y - start.y) + Math.abs(tilt - angle) * 27;
        if (y > start.y) penalty += (y - start.y) * 0.8;
        if (side * (x - start.x) < 4) penalty += 24;
        if (angle < 0 && !small) penalty += 12;
        // Reserve the growing tip in both views, even when the timer is hidden.
        if (side > 0 && !small && cy < -height + 36 + radius) penalty += 125;
        if (penalty >= cost) continue;
        const footprint = bladeFootprint({ base: { x, y }, side, angle, length, width });
        for (const other of occupied) {
          for (const a of footprint) for (const b of other) {
            const dx = a.x - b.x, dy = a.y - b.y;
            const min = a.r + b.r + 3;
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
  const byId = new Map(geometry.leaves.map(leaf => [leaf.sessionId, leaf]));
  const shoots = graph.shoots.map(edge => {
    const parent = axis.find(step => step.id === edge.parentId)!;
    const start = vinePoint(parent, edge.parentT);
    const reach = (edge.end.x - edge.start.x) * 0.39;
    const rise = Math.min((edge.start.y - edge.end.y) * 0.8, start.y - axis.at(-1)!.end.y);
    const end = { x: start.x + reach, y: start.y - rise };
    return {
      ...edge, start, end,
      control: { x: start.x + reach * 0.6, y: start.y - rise * 0.21 },
      control2: { x: end.x - reach * 0.32, y: end.y + rise * 0.58 },
    };
  });
  const placed: Blade[] = [];
  // Space grows with stem height. Preserve larger hero leaves on a sparser
  // vine and leave sky between leaves when a month fills up.
  const density = Math.min(1, Math.sqrt((level * 3 + 1) / Math.max(1, graph.leaves.length)));
  const leaves = graph.leaves.map(node => {
    const source = byId.get(node.id)!;
    const quality = storedQuality(source, qualities?.get(node.id));
    const taskType = types?.get(node.id) ?? null;
    const sprite = nightLeafSprite(quality, taskType, Math.floor(vineHash(node.id) * 2));
    const aspect = getTypeLeafStyle(taskType).aspect;
    const maturity = level < 3 ? 0.82 : 0.53 + 0.09 * level;
    const length = (30 + 54 * (quality ?? 0.32)) * maturity * density;
    const width = length * sprite.height / (sprite.tipX - sprite.baseX) * 0.83 / Math.sqrt(aspect);
    return { ...node, taskType, quality, sprite, length, width, source };
  }).sort((a, b) => b.length - a.length).map(({ id, parentId, t, source, taskType, quality, sprite, length, width }) => {
    const shoot = shoots.find(item => item.id === parentId)!;
    const start = vinePoint(shoot, t);
    const paired = shoots.length === 1 || level === 1;
    const side = paired ? (placed.length % 2 ? 1 : -1) : sideOf(shoot);
    const tilt = source.kind === 'withered' ? 1.25 : level === 1 ? (side > 0 ? -0.55 : -0.25)
      : 0.24 + 0.38 * (quality ?? 0.32) + 0.29 * vineHash(key + id + ':tilt');
    const blade = placeBlade(placed, start, side, length, width, tilt, height);
    placed.push(blade);
    return {
      ...blade, id, parentId, t, start, sprite, quality, taskType, memberIds: memberIds.get(id)!,
      kind: source.kind, opacity: source.opacity, placement: source.placement,
    };
  });
  return { axis, shoots, leaves, height, stake: level >= 3, stemWidth: geometry.trunkWidth * (level < 3 ? 0.22 : 0.32) };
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
      const zoom = tree.height <= gardenVineHeight(1) ? 1.52 : 1.26;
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
