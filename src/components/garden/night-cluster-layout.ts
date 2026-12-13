import { bladeFootprint, nightViewport, type NightLeaf, type NightVine } from './night-vine-geometry';

type Cluster = { leaf: NightLeaf; x: number; y: number; size: number; diameter: number };
type Site = { x: number; y: number; penalty: number };

// The count and its touch target share one centre in the wind layer. Reserve
// the month controls, the rim and a clear strip around the stationary stake.
export function layoutNightClusters(tree: NightVine, width: number, height: number): Cluster[] {
  const groups = tree.leaves.filter(leaf => leaf.memberIds.length > 1);
  if (!groups.length || !width) return [];
  const { rootX, rootY, scale } = nightViewport(tree, 'garden', width, height);
  const foliage = tree.leaves.flatMap(leaf => bladeFootprint(leaf).map(point => ({
    x: rootX + point.x * scale, y: rootY + point.y * scale,
    radius: point.r * scale + (leaf.kind === 'withered' ? 20 : 12),
  })));
  const anchors = groups.map(leaf => {
    const reach = leaf.length * scale * 0.56;
    const offset = leaf.width * scale * 0.23 + 9;
    return {
      leaf, diameter: leaf.memberIds.length >= 100 ? 28 : leaf.memberIds.length >= 10 ? 23 : 21,
      x: rootX + leaf.base.x * scale + leaf.side * (reach * Math.cos(leaf.angle) + offset),
      y: rootY + leaf.base.y * scale + reach * Math.sin(leaf.angle) - offset,
    };
  }).sort((a, b) => a.y - b.y);

  function sites(size: number, step: number) {
    const candidates: Site[] = [];
    for (let x = 8 + size / 2; x <= width - 8 - size / 2; x += step) {
      if (Math.abs(x - rootX) < 23) continue;
      for (let y = 60 + size / 2; y <= rootY - size / 2; y += step) {
        let penalty = 0;
        for (const { x: cx, y: cy, radius } of foliage) {
          const d2 = (x - cx) ** 2 + (y - cy) ** 2;
          if (d2 < radius ** 2) penalty += 20 * (radius - Math.sqrt(d2)) ** 2;
        }
        candidates.push({ x, y, penalty });
      }
    }
    return candidates;
  }

  // Fit beside each silhouette first. On unusually dense, small screens a
  // regular set of independent targets guarantees the last group a slot too.
  function fit(size: number, step: number): Cluster[] | null {
    let available = sites(size, step);
    if (available.length < anchors.length) return null;
    const result: Cluster[] = [];
    for (const anchor of anchors) {
      if (!available.length) return null;
      let best = available[0], cost = Infinity;
      for (const site of available) {
        const distance = (site.x - anchor.x) ** 2 + (site.y - anchor.y) ** 2;
        const score = distance + site.penalty;
        if (score < cost) { best = site; cost = score; }
      }
      result.push({ ...anchor, size, x: best.x, y: best.y });
      available = available.filter(p => Math.abs(p.x - best.x) >= size || Math.abs(p.y - best.y) >= size);
    }
    return result;
  }
  const natural = fit(44, 5);
  if (natural) return natural;
  for (let size = 44; size >= 24; size -= 2) {
    const packed = fit(size, size + 1);
    if (packed) return packed;
  }
  return [];
}
