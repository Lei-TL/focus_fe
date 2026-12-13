import { generateMonthlyTree, type MonthlyTreeInput } from '@/domain/monthly-tree-engine';
import { makeNightVine, nightViewport, temporaryLeaf } from './night-vine-geometry';
import { vinePoint } from './vine-lsystem';

function snapshot(totalCredit: number, count: number, jobs: number): MonthlyTreeInput {
  return {
    seed: '9223372036854775806', month: '2026-12', rulesVersion: 1, asOfLocalDate: '2026-12-13',
    totalCredit, streak: 4,
    sessions: Array.from({ length: count }, (_, index) => ({
      sessionId: 's' + index, workItemId: 'w' + index % jobs, workItemTitle: 'Task',
      localDate: '2026-12-01', status: 'valid', flags: [],
      qualityScore: [0.349, 0.35, 0.799, 0.8, 0][index % 5],
      placement: index % jobs === jobs - 1 ? 'pending' : 'branch',
    })),
  };
}

function renderScene(input: MonthlyTreeInput) {
  const qualities = new Map(input.sessions.map(session => [session.sessionId, session.qualityScore]));
  return makeNightVine(generateMonthlyTree(input), input, new Map([['s0', 'Coding']]), qualities);
}

test('sameSeedSameVine across session order and distinct neighbouring Int64 seeds', () => {
  const input = snapshot(85000, 16, 4);
  const tree = renderScene(input);
  expect(renderScene({ ...input, sessions: [...input.sessions].reverse() })).toEqual(tree);
  expect(renderScene({ ...input, seed: '9223372036854775807' }).axis).not.toEqual(tree.axis);
});

test('fiveGrowthStages keep the garden soil and pot fixed and leaf bases connected', () => {
  const stages = [[2400, 2, 1], [9000, 5, 2], [28000, 9, 3], [85000, 16, 4], [205000, 26, 6]];
  const trees = stages.map(([credit, leaves, jobs]) => renderScene(snapshot(credit, leaves, jobs)));
  expect(trees.map(tree => tree.leaves.length)).toEqual([2, 5, 9, 16, 26]);
  expect(trees.map(tree => tree.axis.length)).toEqual([1, 2, 4, 8, 16]);
  expect(trees.map(tree => tree.stake)).toEqual([false, false, true, true, true]);
  const baseline = nightViewport(trees[0], 'garden', 390, 610);
  expect(baseline.scale).toBeGreaterThan(nightViewport(trees[4], 'garden', 390, 610).scale);
  trees.forEach((tree, index) => {
    if (index) expect(tree.height).toBeGreaterThan(trees[index - 1].height);
    const frame = nightViewport(tree, 'garden', 390, 610);
    expect(frame.rootY).toBe(baseline.rootY);
    expect(frame.potWidth).toBe(baseline.potWidth);
    if (index) {
      const previous = trees[index - 1];
      const before = nightViewport(previous, 'garden', 390, 610);
      expect(frame.scale * tree.height).toBeGreaterThan(before.scale * previous.height);
    }
    for (const shoot of tree.shoots) {
      const parent = tree.axis.find(edge => edge.id === shoot.parentId)!;
      expect(shoot.start).toEqual(vinePoint(parent, shoot.parentT));
    }
    for (const leaf of tree.leaves) {
      const shoot = tree.shoots.find(item => item.id === leaf.parentId)!;
      expect(leaf.start).toEqual(vinePoint(shoot, leaf.t));
      expect(leaf.placement === 'pending').toBe(shoot.pending);
    }
  });
});

test('temporaryLeafFollowsStem without persisting, moving the other leaves or escaping the crop', () => {
  for (const input of [snapshot(0, 0, 1), snapshot(2400, 2, 1), snapshot(9000, 5, 2),
    snapshot(28000, 9, 3), snapshot(85000, 16, 4), snapshot(205000, 26, 6)]) {
    const tree = renderScene(input);
    const sprout = temporaryLeaf(tree, 'focus', 0);
    const grown = temporaryLeaf(tree, 'focus', 1);
    expect(sprout?.start).toEqual(tree.axis.at(-1)!.end);
    expect(grown?.start).toEqual(sprout?.start);
    expect(grown!.length).toBeGreaterThan(sprout!.length);
    expect(temporaryLeaf(tree, 'garden', 1)).toBeNull();
    expect(temporaryLeaf(tree, 'focus', undefined)).toBeNull();
    expect(temporaryLeaf(tree, 'focus', 2)).toEqual(grown);
    expect(tree).toEqual(renderScene(input));
    for (const [width, height] of [[390, 484], [390, 430], [320, 210], [320, 260], [360, 260]]) {
      const frame = nightViewport(tree, 'focus', width, height);
      const tipX = frame.rootX + grown!.tip.x * frame.scale;
      const tipY = frame.rootY + grown!.tip.y * frame.scale;
      expect(tipX).toBeLessThan(width - 8);
      expect(tipY).toBeGreaterThan(8);
      expect(tipY).toBeLessThan(height - 8);
    }
  }
});

test('keeps stored quality thresholds, unknown scores, work types and cancellation separate', () => {
  const input = snapshot(28000, 8, 2);
  input.sessions[5].status = 'cancelled';
  input.sessions[6].status = 'invalid';
  input.sessions[7].status = 'unknown';
  const { leaves } = renderScene(input);
  const byId = new Map(leaves.map(leaf => [leaf.id, leaf]));
  expect(byId.size).toBe(6);
  expect(byId.get('s0')).toMatchObject({ taskType: 'Coding', quality: 0.349 });
  expect(byId.get('s0')!.sprite.x).toBeGreaterThan(627);
  expect(byId.get('s0')!.sprite.y).toBeGreaterThan(627);
  for (const id of ['s1', 's2']) {
    expect(byId.get(id)!.sprite.x).toBeLessThan(627);
    expect(byId.get(id)!.sprite.y).toBeGreaterThan(627);
  }
  expect(byId.get('s3')!.sprite.y).toBeLessThan(627);
  expect(byId.get('s4')!.quality).toBe(0);
  expect(byId.get('s5')).toMatchObject({ kind: 'withered', quality: null });
  expect(byId.get('s5')!.opacity).toBeLessThan(1);
  expect(makeNightVine(generateMonthlyTree(input), input).leaves.every(leaf => leaf.quality === null)).toBe(true);
});
