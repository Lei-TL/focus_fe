import snapshot from './vine-final-pairs-fixture.json';
import { toTreeInput } from '@/services/monthly-tree-view';
import { generateMonthlyTree } from '@/domain/monthly-tree-engine';
import { getScoredSessionQualities, getScoredSessionTypes } from './skia-leaf-styles';
import { buildVineGroups, leafPolygon, polygonsIntersect } from './vine-render-layout';
import { makeVineScene } from './vine-tree-scene';
import type { MonthlyTreeSnapshot } from '@/services/monthly-tree-service';

test('keeps the two residual Testing/Documentation pairs apart without hiding sessions or changing size', () => {
  const data = snapshot as unknown as MonthlyTreeSnapshot;
  const geometry = generateMonthlyTree(toTreeInput(data));
  const scene = makeVineScene(geometry, data, getScoredSessionTypes(data), getScoredSessionQualities(data));
  const groups = buildVineGroups(scene.leaves, false);
  const pairs = [
    ['80618325-915c-4b4a-889b-d67c12ac6d1a', 'dcd339fe-6471-4b2c-8f64-b9ca867193ff'],
    ['272fc0e0-4a87-406f-bf12-9f1c15915969', '3a60176a-0bad-45e5-b6d3-26f83f338d02'],
  ];
  expect(groups.flatMap(group => group.members.map(member => member.id)).sort()).toEqual(scene.leaves.map(leaf => leaf.id).sort());
  for (const [a, b] of pairs) {
    const first = groups.find(group => group.leaf.id === a)!.leaf;
    const second = groups.find(group => group.leaf.id === b)!.leaf;
    expect(first.radius).toBeCloseTo(6.1 + 2.9 * first.quality!);
    expect(second.radius).toBeCloseTo(6.1 + 2.9 * second.quality!);
    expect(polygonsIntersect(leafPolygon(first), leafPolygon(second))).toBe(false);
  }
});
