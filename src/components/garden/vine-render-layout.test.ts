import type { SkiaSceneLeaf } from './skia-tree-scene';
import { buildVineGroups, leafPolygon, polygonsIntersect } from './vine-render-layout';
import { getLeafShape } from './skia-leaf-styles';

const leaf = (id: string, x: number, workItemId = 'work', placement: SkiaSceneLeaf['placement'] = 'branch', kind: SkiaSceneLeaf['kind'] = 'valid'): SkiaSceneLeaf => ({ id, workItemId, placement, kind, quality: kind === 'valid' ? 1 : null, taskType: 'Documentation', anchor: { x, y: 0 }, center: { x, y: 0 }, radius: 9, angle: 0, opacity: 1, spriteVariant: 0 });

test('detects overlap between real wide silhouettes even when small radius circles do not overlap', () => {
  const a = leaf('a', 0); const b = { ...leaf('b', 17), angle: Math.PI };
  expect(Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y)).toBeGreaterThan((a.radius + b.radius) * 0.7);
  expect(polygonsIntersect(leafPolygon(a), leafPolygon(b))).toBe(true);
});

test('counts identical silhouettes as overlapping', () => {
  const shape = leafPolygon(leaf('a', 0));
  expect(polygonsIntersect(shape, shape)).toBe(true);
});

test.each([
  [0, true],
  [2e-9, true],
  [2e-8, false],
])('preserves diagonal edge contact at offset %s', (offset, expected) => {
  const lower = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 }];
  const upper = [{ x: 0.75, y: 1.25 + offset }, { x: 1.25, y: 0.75 + offset }, { x: 2, y: 2 }];
  expect(polygonsIntersect(lower, upper)).toBe(expected);
  expect(polygonsIntersect(upper, lower)).toBe(expected);
});

test('dense grouping preserves each eligible ID once and never merges placement or cancellation', () => {
  const leaves = [leaf('a', 0), leaf('b', 1), leaf('c', 2, 'work', 'pending'), leaf('d', 3, 'work', 'pending', 'withered'), leaf('e', 4, 'other')];
  const groups = buildVineGroups(leaves, true);
  expect(groups.flatMap(group => group.members.map(member => member.id)).sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  expect(groups.every(group => group.members.every(member => member.workItemId === group.leaf.workItemId && member.placement === group.leaf.placement && member.kind === group.leaf.kind))).toBe(true);
  expect(groups.find(group => group.members.length === 2)?.leaf.radius).toBe(9);
  expect(buildVineGroups([...leaves].reverse(), true)).toEqual(groups);
});

test('chooses an actual group member whose silhouette is less obscured by another group', () => {
  const leaves = [leaf('a', 0), leaf('b', 70), leaf('c', 100), leaf('other', 70, 'other')];
  const groups = buildVineGroups(leaves, true);
  const work = groups.find(group => group.leaf.workItemId === 'work')!;
  const other = groups.find(group => group.leaf.workItemId === 'other')!;
  expect(work.members.map(item => item.id)).toEqual(['a', 'b', 'c']);
  expect(polygonsIntersect(leafPolygon(work.leaf), leafPolygon(other.leaf))).toBe(false);
  expect(work.members).toContainEqual(work.leaf);
});

test('withered conservative hull contains sampled points of both rendered cubic curves', () => {
  const sample = { ...leaf('w', 0, 'work', 'pending', 'withered'), angle: 0.73 };
  const polygon = leafPolygon(sample);
  const inside = (point: { x: number; y: number }) => {
    const sides = polygon.map((a, i) => { const b = polygon[(i + 1) % polygon.length]; return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x); });
    return sides.every(side => side >= -1e-8) || sides.every(side => side <= 1e-8);
  };
  const curves = [ [[-1,0],[-0.35,0.58],[0.45,0.64],[1,0]], [[0.55,-0.38],[0.1,-0.63],[-0.35,-0.58],[-1,0]] ];
  const shape = getLeafShape(sample.taskType, sample.quality);
  for (const curve of curves) for (let i = 0; i <= 100; i++) {
    const t = i / 100, u = 1 - t;
    const x = (u ** 3 * curve[0][0] + 3 * u * u * t * curve[1][0] + 3 * u * t * t * curve[2][0] + t ** 3 * curve[3][0]) * sample.radius * 0.85 * shape.aspect;
    const y = (u ** 3 * curve[0][1] + 3 * u * u * t * curve[1][1] + 3 * u * t * t * curve[2][1] + t ** 3 * curve[3][1]) * sample.radius * 1.25 * shape.crossAspect;
    expect(inside({ x: x * Math.cos(sample.angle) - y * Math.sin(sample.angle), y: x * Math.sin(sample.angle) + y * Math.cos(sample.angle) })).toBe(true);
  }
});
