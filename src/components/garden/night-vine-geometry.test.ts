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

test('grouping keeps every drawable session once and the original representative score and placement', () => {
  const data = snapshot(145000, 58, 9);
  for (const session of data.sessions.slice(0, 3)) session.status = 'cancelled';
  data.sessions[3].placement = 'pending';
  data.sessions[56].status = 'unknown';
  data.sessions[57].status = 'invalid';
  const types = new Map(data.sessions.map(session => [session.sessionId, 'Testing']));
  const qualities = new Map(data.sessions.map(session => [session.sessionId, session.qualityScore]));
  const geometry = generateMonthlyTree(data);
  const tree = makeNightVine(geometry, data, types, qualities, true);
  expect(tree.leaves).toHaveLength(13);
  expect(tree.leaves.flatMap(leaf => leaf.memberIds).sort()).toEqual(geometry.leaves.map(leaf => leaf.sessionId));
  for (const leaf of tree.leaves) {
    const first = geometry.leaves.find(item => item.sessionId === leaf.id)!;
    expect(leaf.quality).toBe(first.kind === 'valid' ? qualities.get(leaf.id) : null);
    expect(leaf.opacity).toBe(first.opacity);
    expect(leaf.taskType).toBe('Testing');
    expect(leaf.memberIds).toEqual(geometry.leaves.filter(item => item.workItemId === first.workItemId
      && item.placement === leaf.placement && item.kind === leaf.kind).map(item => item.sessionId));
  }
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

test('a mature vine leaves a central channel for the coil and keeps every scored blade', () => {
  const data = snapshot(205000, 26, 6);
  const tree = renderScene(data);
  expect(tree.leaves.map(leaf => leaf.id).sort()).toEqual(data.sessions.map(session => session.sessionId).sort());
  expect(tree.stemWidth).toBeGreaterThan(8);
  expect(renderScene({ ...data, streak: 20 }).stemWidth).toBeGreaterThan(tree.stemWidth);
  expect(tree.leaves[0].base).toEqual(tree.axis.at(-1)!.end);
  const lower = tree.leaves.slice(1);
  expect(lower.some(leaf => Math.abs(leaf.base.x) < 25 && leaf.length < 30)).toBe(true);
  expect(lower.some(leaf => Math.abs(leaf.base.x) > 35 && leaf.length > 50)).toBe(true);
  expect(tree.leaves.some(leaf => leaf.length > 50)).toBe(true);
  expect(tree.leaves.some(leaf => leaf.length < 22)).toBe(true);
  for (const [i, step] of tree.axis.entries()) {
    if (!i) continue;
    const previous = tree.axis[i - 1];
    expect(step.start).toEqual(previous.end);
    expect(step.control.x - step.start.x).toBeCloseTo(previous.end.x - previous.control2.x);
    expect(step.control.y - step.start.y).toBeCloseTo(previous.end.y - previous.control2.y);
  }
});

test.each([
  { credit: 28000, count: 9, jobs: 3 },
  { credit: 205000, count: 26, jobs: 6 },
])('keeps all $count full-score blades within the crown and their shoulders clear of the stake', ({ credit, count, jobs }) => {
  const data = snapshot(credit, count, jobs);
  for (const session of data.sessions) session.qualityScore = 1;
  const tree = renderScene(data);
  expect(tree.leaves).toHaveLength(count);
  expect(tree.leaves.every(leaf => leaf.quality === 1)).toBe(true);
  const area = tree.leaves.reduce((sum, leaf) => sum + leaf.length * leaf.width, 0);
  expect(area).toBeLessThanOrEqual(228 * tree.height * 0.5 + 0.01);
  for (const leaf of tree.leaves) {
    if (leaf.base === tree.axis.at(-1)!.end) continue;
    // Sample the outer lobe behind the vein junction as the leaf droops.
    const shoulder = Math.abs(leaf.base.x) - leaf.width * 0.37 * Math.abs(Math.sin(leaf.angle));
    expect(shoulder).toBeGreaterThan(10);
  }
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
