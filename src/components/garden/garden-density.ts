import type { MonthlyTreeGeometry, TreeGroup, TreeLeaf } from '@/domain/monthly-tree-engine';

const CROWN_LIMIT = 40;
const MAX_WAITING_ITEMS = 4;

// Match the compact night vine bucket exactly, before any SVG-only merging.
function groupLeaves(leaves: TreeLeaf[]): TreeGroup[] {
  const buckets = new Map<string, TreeLeaf[]>();
  for (const leaf of leaves) {
    const key = JSON.stringify([leaf.workItemId, leaf.placement, leaf.kind]);
    const bucket = buckets.get(key) ?? [];
    bucket.push(leaf);
    buckets.set(key, bucket);
  }
  return [...buckets].map(([id, members]) => ({
    id: `display-${id}`, workItemId: members[0].workItemId, kind: members[0].kind,
    placement: members[0].placement, count: members.length, sessionIds: members.map(leaf => leaf.sessionId),
    x: members.reduce((sum, leaf) => sum + leaf.x, 0) / members.length,
    y: members.reduce((sum, leaf) => sum + leaf.y, 0) / members.length,
  }));
}

export function gardenDensity(geometry: MonthlyTreeGeometry) {
  const { leaves, groups, branchesTruncated } = geometry;
  const pending = new Set(leaves.filter(leaf => leaf.placement === 'pending').map(leaf => leaf.workItemId));
  const individual = leaves.length > 0 && leaves.length <= 100 && !groups.length && !branchesTruncated;
  const svgCrown = individual && leaves.length <= CROWN_LIMIT && pending.size <= MAX_WAITING_ITEMS;
  const buckets = groupLeaves(leaves);
  const groupedVine = individual && !svgCrown && buckets.length <= CROWN_LIMIT;
  // makeNightVine also compacts the smallest, early-stage crown above 12 leaves.
  const vineHasCounts = (groupedVine || (geometry.levels === 1 && leaves.length > 12)) && buckets.length < leaves.length;
  const fallback = svgCrown || !leaves.length ? geometry : {
    ...geometry, leaves: [], groups: mergeFallbackGroups([...groups, ...buckets]),
  };
  return { svgCrown, groupedVine, vineHasCounts, fallback };
}

// The previous 75-unit hit circles could cover a chain of neighboring groups.
// Consume each connected set once so the visible total matches the lookup.
export function mergeFallbackGroups(groups: TreeGroup[]): TreeGroup[] {
  const remaining = new Set(groups);
  const merged: TreeGroup[] = [];
  for (const first of remaining) {
    remaining.delete(first);
    const members = [first];
    for (const current of members) {
      for (const candidate of remaining) {
        if (candidate.kind !== current.kind || candidate.placement !== current.placement) continue;
        if (Math.hypot(candidate.x - current.x, candidate.y - current.y) > 150) continue;
        members.push(candidate);
        remaining.delete(candidate);
      }
    }
    const sessionIds = members.flatMap(group => group.sessionIds);
    merged.push(members.length === 1 ? first : {
      ...first, workItemId: null, sessionIds, count: sessionIds.length,
      x: members.reduce((sum, group) => sum + group.x * group.count, 0) / sessionIds.length,
      y: members.reduce((sum, group) => sum + group.y * group.count, 0) / sessionIds.length,
    });
  }
  return merged;
}

// Assign the closest unoccupied cell in the rendered SVG square. Only the
// labels move. Their original anchors remain available for the connecting twig.
export function layoutFallbackGroups(groups: TreeGroup[], frame: { minX: number; minY: number; side: number; width: number }) {
  const { minX, minY, side } = frame;
  const width = Math.min(frame.width, 300);
  const unit = side / width;
  const columns = Math.max(1, Math.floor(width / 48), Math.ceil(Math.sqrt(groups.length)));
  const cell = side / columns;
  const slots = Array.from({ length: columns ** 2 }, (_, index) => ({
    x: minX + (index % columns + 0.5) * cell,
    y: minY + (Math.floor(index / columns) + 0.5) * cell,
  }));
  const touchRadius = Math.min(cell / 2, 24 * unit);
  const radius = Math.min(cell * 0.4, 16 * unit);
  const fontSize = Math.min(radius * 0.8, 13 * unit);
  return groups.map(group => {
    const distance = (point: { x: number; y: number }) => Math.hypot(group.x - point.x, group.y - point.y);
    const nearest = slots.reduce((best, slot) => distance(slot) < distance(best) ? slot : best);
    slots.splice(slots.indexOf(nearest), 1);
    return { group, ...nearest, radius, touchRadius, fontSize };
  });
}
