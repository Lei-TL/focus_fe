import { generateMonthlyTree, type MonthlyTreeInput } from '@/domain/monthly-tree-engine';
import { layoutNightClusters } from './night-cluster-layout';
import { makeNightVine, nightViewport } from './night-vine-geometry';

function month(total: number, jobs: number, cancelled = 0, credit = 145000) {
  const input: MonthlyTreeInput = {
    seed: '9223372036854775807', month: '2026-11', asOfLocalDate: '2026-11-30',
    totalCredit: credit, rulesVersion: 1, streak: 16,
    sessions: Array.from({ length: total }, (_, i) => ({
      sessionId: 's' + i, workItemId: 'w' + i % jobs, workItemTitle: 'Việc',
      localDate: '2026-11-03', flags: [], placement: i % jobs < 5 ? 'pending' : 'branch',
      status: i < cancelled ? 'cancelled' : 'valid', qualityScore: i < cancelled ? null : 0.95,
    })),
  };
  const qualities = new Map(input.sessions.map(row => [row.sessionId, row.qualityScore]));
  return makeNightVine(generateMonthlyTree(input), input, undefined, qualities, true);
}

test.each([
  [390, 610, 56, 9, 3, 145000],
  [320, 430, 41, 5, 0, 84500],
  [280, 340, 100, 40, 0, 210000],
  [360, 530, 100, 1, 0, 210000],
  [320, 340, 100, 20, 0, 2400],
])('reserves separate targets at %i × %i for %i sessions and %i jobs', (width, height, total, jobs, cancelled, credit) => {
  const tree = month(total, jobs, cancelled, credit);
  const { rootX, rootY } = nightViewport(tree, 'garden', width, height);
  const labels = layoutNightClusters(tree, width, height);
  expect(labels).toHaveLength(jobs);
  expect(labels.map(label => label.leaf.id).sort()).toEqual(
    tree.leaves.filter(leaf => leaf.memberIds.length > 1).map(leaf => leaf.id).sort()
  );
  for (const [index, label] of labels.entries()) {
    const { x, y, size, diameter } = label;
    expect(size).toBeGreaterThanOrEqual(jobs <= 9 ? 44 : 24);
    expect(diameter).toBeLessThanOrEqual(size);
    expect(x - size / 2).toBeGreaterThanOrEqual(0);
    expect(x + size / 2).toBeLessThanOrEqual(width);
    expect(y - size / 2).toBeGreaterThanOrEqual(58);
    expect(y + size / 2).toBeLessThanOrEqual(rootY);
    expect(Math.abs(x - rootX)).toBeGreaterThan(diameter / 2 + 7);
    for (const other of labels.slice(0, index)) {
      expect(Math.max(Math.abs(x - other.x), Math.abs(y - other.y)))
        .toBeGreaterThanOrEqual((size + other.size) / 2);
    }
  }
});

test('waits for the measured stage and keeps a sparse month free of labels', () => {
  const tree = month(40, 40);
  expect(layoutNightClusters(tree, 390, 610)).toEqual([]);
  expect(layoutNightClusters(month(56, 9, 3), 0, 610)).toEqual([]);
});
