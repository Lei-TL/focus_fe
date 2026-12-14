import type { MonthlyTreeGeometry } from '@/domain/monthly-tree-engine';
import { getLeafShape, isYoungLeaf, leafOutlinePoints } from './skia-leaf-styles';
import type { SkiaSceneLeaf } from './skia-tree-scene';
import { buildVineGraph, gardenVineHeight, vinePoint } from './vine-lsystem';
import { buildVineGroups, leafPolygon, polygonsIntersect } from './vine-render-layout';

type Point = { x: number; y: number };
type Stem = { id: string; workItemId: string; path: string; pending: boolean; end: Point };
type LeafPolygon = ReturnType<typeof leafPolygon>;
type LeafCandidate = Pick<SkiaSceneLeaf, 'angle' | 'center'> & { distance: number; polygon?: LeafPolygon };
export type VineIdentity = { seed: string; month: string; rulesVersion: number };
const hash = (text: string) => { let value = 2166136261; for (const c of text) value = Math.imul(value ^ c.charCodeAt(0), 16777619); return (value >>> 0) / 4294967295; };
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

function candidatePolygon(leaf: SkiaSceneLeaf, candidate: LeafCandidate): LeafPolygon {
  return candidate.polygon ??= leafPolygon({ ...leaf, angle: candidate.angle, center: candidate.center });
}

function memoizedPolygonIntersection() {
  const results = new WeakMap<LeafPolygon, WeakMap<LeafPolygon, boolean>>();
  return (first: LeafPolygon, second: LeafPolygon) => {
    const resultsForFirst = results.get(first);
    const cached = resultsForFirst?.get(second) ?? results.get(second)?.get(first);
    if (cached !== undefined) return cached;
    const intersects = polygonsIntersect(first, second);
    const row = resultsForFirst ?? new WeakMap<LeafPolygon, boolean>();
    row.set(second, intersects);
    if (!resultsForFirst) results.set(first, row);
    return intersects;
  };
}

/** Presentation only: all data-bearing leaves originate in the versioned engine. */
export function makeVineScene(geometry: MonthlyTreeGeometry, identity: VineIdentity, types: ReadonlyMap<string, string | null> = new Map(), qualities: ReadonlyMap<string, number | null> = new Map()) {
  const level = Math.max(1, Math.min(5, geometry.levels));
  const seedKey = JSON.stringify([identity.seed, identity.month, identity.rulesVersion]);
  const height = gardenVineHeight(level);
  const grouped = new Map<string, { workItemId: string; placement: 'branch' | 'pending'; leaves: typeof geometry.leaves }>();
  // The engine also records closed work items with sessions that cannot be
  // drawn as leaves. Keep those branches without inventing a session leaf.
  for (const branch of geometry.branches) {
    const key = JSON.stringify([branch.workItemId, 'branch']);
    grouped.set(key, { workItemId: branch.workItemId, placement: 'branch', leaves: [] });
  }
  for (const leaf of geometry.leaves) {
    const key = JSON.stringify([leaf.workItemId, leaf.placement]);
    const group = grouped.get(key) ?? { workItemId: leaf.workItemId, placement: leaf.placement, leaves: [] };
    group.leaves.push(leaf); grouped.set(key, group);
  }
  const groups = [...grouped.entries()].sort(([a], [b]) => compare(a, b));
  const graph = buildVineGraph(level, seedKey, groups.map(([id, group]) => ({ id, workItemId: group.workItemId, pending: group.placement === 'pending', leafIds: group.leaves.map(leaf => leaf.sessionId) })), { gardenLayout: true });
  const command = (edge: typeof graph.axis[number]) => ` C ${edge.control.x} ${edge.control.y} ${edge.control2.x} ${edge.control2.y} ${edge.end.x} ${edge.end.y}`;
  const axis = `M ${graph.axis[0].start.x} ${graph.axis[0].start.y}` + graph.axis.map(command).join('');
  const last = graph.axis[graph.axis.length - 1];
  const axisBody = graph.axis.length > 1 ? `M ${graph.axis[0].start.x} ${graph.axis[0].start.y}` + graph.axis.slice(0, -1).map(command).join('') : '';
  const axisTip = `M ${last.start.x} ${last.start.y}${command(last)}`;
  const tip = last.end;
  const tendril = level === 1
    ? `M ${tip.x} ${tip.y} Q ${tip.x + 3} ${tip.y - 6} ${tip.x + 8} ${tip.y - 8}`
    : `M ${tip.x} ${tip.y} c 4 -7 13 -13 16 -6 c 2 4 -3 7 -6 4`;
  const leaves: SkiaSceneLeaf[] = []; const stems: Stem[] = [];
  const dense = level === 1 && geometry.leaves.length > 12;
  // On the shortest axis, the search revisits the same candidate pairs often.
  const intersects = dense ? memoizedPolygonIntersection() : polygonsIntersect;
  const placedPolygons: LeafPolygon[] = [];
  const candidatesById = new Map<string, LeafCandidate[]>();
  groups.forEach(([id, group]) => {
    const pending = group.placement === 'pending';
    const shoot = graph.shoots.find(edge => edge.id === id)!;
    const { start, end } = shoot;
    const side = end.x > start.x ? 1 : -1;
    stems.push({ id, workItemId: group.workItemId, pending, end, path: `M ${start.x} ${start.y} C ${shoot.control.x} ${shoot.control.y} ${shoot.control2.x} ${shoot.control2.y} ${end.x} ${end.y}` });
    const sorted = [...group.leaves].sort((a, b) => compare(a.sessionId, b.sessionId));
    sorted.forEach((leaf, i) => {
      const anchor = graph.leaves.find(item => item.id === leaf.sessionId)!.anchor;
      const tilt = 0.58 + (hash(seedKey + leaf.sessionId) - 0.5) * 0.4;
      const baseAngle = level === 1 && sorted.length <= 3
        ? (i % 2 === 0 ? Math.PI + tilt * 0.6 : -tilt * 0.75)
        : side > 0 ? (i % 2 ? tilt : -tilt) : Math.PI - (i % 2 ? tilt : -tilt);
      const supplied = qualities.get(leaf.sessionId);
      const quality = leaf.kind === 'valid' && supplied !== undefined && supplied !== null && Number.isFinite(supplied) && supplied >= 0 && supplied <= 1 ? supplied : null;
      const type = types.get(leaf.sessionId) ?? null;
      const radius = quality === null ? 6.6 : 6.1 + 2.9 * quality;
      const shape = getLeafShape(type, quality);
      const offset = leaf.kind === 'withered' ? radius * 0.85 * shape.aspect : -leafOutlinePoints(type, quality, radius)[32].x;
      // Keep the actual graph anchor but fan the petiole away from nearby
      // leaves of other work items. Stable sorted IDs make the pass repeatable.
      const angles = [0, -0.4, 0.4, -0.8, 0.8, -1.2, 1.2, -1.6, 1.6].map(delta => baseAngle + delta);
      const candidates = [2.5, 6, 10, 14, 18].flatMap(distance => angles.map(angle => {
        const center = { x: anchor.x + Math.cos(angle) * (offset + distance), y: anchor.y + Math.sin(angle) * (offset + distance) };
        return { angle, center, distance };
      }));
      candidatesById.set(leaf.sessionId, candidates);
      const sample: SkiaSceneLeaf = { id: leaf.sessionId, workItemId: leaf.workItemId, quality, taskType: type, spriteVariant: quality !== null && isYoungLeaf(quality) ? 3 : Math.floor(hash(leaf.sessionId) * 3), anchor, center: anchor, radius, angle: baseAngle, placement: leaf.placement, kind: leaf.kind, opacity: leaf.opacity };
      let best = candidates[0];
      let bestPenalty = Infinity;
      for (const candidate of candidates) {
        const polygon = candidatePolygon(sample, candidate);
        let penalty = candidate.distance;
        for (let index = 0; index < placedPolygons.length && penalty < bestPenalty; index++) {
          if (intersects(polygon, placedPolygons[index])) penalty += leaves[index].workItemId === leaf.workItemId ? 100 : 400;
        }
        if (penalty < bestPenalty) {
          best = candidate;
          bestPenalty = penalty;
        }
        // Distances increase in candidate order. Any intersection costs
        // more than the entire distance range, so the first clear slot wins.
        if (penalty === candidate.distance) break;
      }
      leaves.push({ ...sample, angle: best.angle, center: best.center });
      placedPolygons.push(candidatePolygon(sample, best));
    });
  });
  const moveToClearerPosition = (index: number, others: LeafPolygon[]) => {
    const current = leaves[index];
    const score = (polygon: LeafPolygon, limit = Infinity) => {
      let intersections = 0;
      for (const other of others) {
        if (intersects(polygon, other) && ++intersections >= limit) break;
      }
      return intersections;
    };
    let bestScore = score(placedPolygons[index]);
    if (!bestScore) return false;
    let best: LeafCandidate | undefined;
    for (const candidate of candidatesById.get(current.id) ?? []) {
      const nextScore = score(candidatePolygon(current, candidate), bestScore);
      if (nextScore < bestScore) {
        best = candidate;
        bestScore = nextScore;
        if (!bestScore) break;
      }
    }
    if (!best) return false;
    leaves[index] = { ...current, angle: best.angle, center: best.center };
    placedPolygons[index] = candidatePolygon(current, best);
    return true;
  };
  // Greedy placement cannot see later leaves. Revisit actual leaves against the
  // final set up to twice, accepting strictly fewer intersecting silhouettes.
  for (let pass = 0; pass < 2; pass++) {
    let moved = false;
    for (let i = 0; i < leaves.length; i++) {
      const others = placedPolygons.filter((_, index) => index !== i);
      if (moveToClearerPosition(i, others)) moved = true;
    }
    if (!moved) break;
  }
  // A representative can still be obscured by a representative from another
  // bucket even when an unseen member held the better greedy position.
  for (let pass = 0; pass < 2; pass++) {
    const rendered = buildVineGroups(leaves, dense)
      .map(group => leaves.findIndex(leaf => leaf.id === group.leaf.id));
    let moved = false;
    for (const index of rendered) {
      if (index < 0) continue;
      const others = rendered.filter(other => other !== index && other >= 0).map(other => placedPolygons[other]);
      if (moveToClearerPosition(index, others)) moved = true;
    }
    if (!moved) break;
  }
  const stakeX = 209;
  const stakeTop = 480 - height + 15;
  const frame = level >= 3 ? `M ${stakeX} 480 V ${stakeTop}` : '';
  const tieConnections: { edgeId: string; t: number; point: Point; path: string }[] = [];
  if (frame) for (const edge of graph.axis) {
    const fromLeft = edge.start.x <= stakeX;
    if (fromLeft === (edge.end.x <= stakeX)) continue;
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if ((vinePoint(edge, mid).x <= stakeX) === fromLeft) lo = mid;
      else hi = mid;
    }
    const t = (lo + hi) / 2;
    const point = vinePoint(edge, t);
    if (point.y < stakeTop || tieConnections.some(tie => Math.abs(tie.point.y - point.y) < 28)) continue;
    const path = `M ${point.x} ${point.y} c -4 -4 4 -8 6 -4 c 2 3 -2 6 -5 4`;
    tieConnections.push({ edgeId: edge.id, t, point, path });
  }
  // The engine maps streak to trunkWidth. Scaling keeps a vine-like silhouette
  // while preserving its monotonic streak signal and the engine's cap.
  const axisWidth = geometry.trunkWidth * (level === 1 ? 0.23 : 0.3);
  return { height, frame, axis, axisBody, axisTip, tendril, axisWidth, stems, leaves, ties: tieConnections.map(tie => tie.path), tieConnections, graph };
}
