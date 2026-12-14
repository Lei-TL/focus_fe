import { generateMonthlyTree, type MonthlyTreeInput } from '@/domain/monthly-tree-engine';
import { makeVineScene } from './vine-tree-scene';
import { vinePoint } from './vine-lsystem';

const base: MonthlyTreeInput = { seed: '123', month: '2026-10', asOfLocalDate: '2026-10-31', rulesVersion: 1, totalCredit: 18000, streak: 2, sessions: [] };
const session = (id: string, status: 'valid' | 'cancelled' | 'invalid' | 'unknown', placement: 'branch' | 'pending' | 'unknown' = 'branch') => ({ sessionId: id, workItemId: id === 'pending' ? 'open' : 'closed', workItemTitle: id, localDate: '2026-10-01', status, qualityScore: status === 'valid' ? 0.5 : null, placement, flags: [] });

test('keeps only engine eligible session leaves and preserves waiting, cancellation and quality', () => {
  const input = { ...base, sessions: [session('zero', 'valid'), session('pending', 'valid', 'pending'), session('cancelled', 'cancelled'), session('invalid', 'invalid'), session('unknown', 'unknown', 'unknown')] };
  input.sessions[0].qualityScore = 0;
  const scene = makeVineScene(generateMonthlyTree(input), input, new Map([['zero', 'Coding']]), new Map([['zero', 0], ['pending', null]]));
  expect(scene.leaves.map(l => l.id).sort()).toEqual(['cancelled', 'pending', 'zero']);
  expect(scene.leaves.find(l => l.id === 'cancelled')?.kind).toBe('withered');
  expect(scene.leaves.find(l => l.id === 'pending')?.placement).toBe('pending');
  expect(scene.leaves.find(l => l.id === 'zero')).toMatchObject({ quality: 0, taskType: 'Coding' });
  expect(scene.leaves.find(l => l.id === 'pending')?.quality).toBeNull();
  expect(makeVineScene(generateMonthlyTree(input), input).leaves.find(l => l.id === 'zero')?.quality).toBeNull();
});

test('is deterministic across input order, grows with credit, and does not invent leaves', () => {
  const sessions = Array.from({ length: 37 }, (_, i) => ({ ...session(`s${i}`, 'valid'), workItemId: `w${i % 5}` }));
  const scene = (credit: number, list = sessions) => makeVineScene(generateMonthlyTree({ ...base, totalCredit: credit, sessions: list }), base);
  expect(scene(18000)).toEqual(scene(18000, [...sessions].reverse()));
  expect(scene(18000).leaves).toHaveLength(37);
  expect(scene(18000).height).toBeGreaterThan(scene(0).height);
  expect(scene(0, []).leaves).toHaveLength(0);
  expect(scene(0, [sessions[0]]).leaves).toHaveLength(1);
});

test('shows closed work with only invalid or unknown sessions as bare branches', () => {
  const sessions = [
    { ...session('invalid', 'invalid'), workItemId: 'invalid-only' },
    { ...session('unknown', 'unknown'), workItemId: 'unknown-only' },
  ];
  const geometry = generateMonthlyTree({ ...base, sessions });
  const scene = makeVineScene(geometry, base);
  expect(geometry.branches.map(branch => branch.workItemId).sort()).toEqual(['invalid-only', 'unknown-only']);
  expect(scene.stems.map(stem => stem.workItemId).sort()).toEqual(['invalid-only', 'unknown-only']);
  expect(scene.leaves).toHaveLength(0);
  expect(scene.stems.every(stem => !stem.pending)).toBe(true);
});

test.each([
  ['branch', 0], ['pending', 0], ['branch', 18000], ['pending', 18000], ['branch', 500000], ['pending', 500000],
] as const)('preserves seed-dependent geometry for %s sessions with %i credit', (placement, totalCredit) => {
  const sessions = [session('seeded', 'valid', placement)];
  const first = makeVineScene(generateMonthlyTree({ ...base, totalCredit, seed: '1', sessions }), { ...base, seed: '1' });
  const repeat = makeVineScene(generateMonthlyTree({ ...base, totalCredit, seed: '1', sessions }), { ...base, seed: '1' });
  const other = makeVineScene(generateMonthlyTree({ ...base, totalCredit, seed: '9876', sessions }), { ...base, seed: '9876' });
  expect(first).toEqual(repeat);
  expect(first.axis).not.toEqual(other.axis);
  expect(first.leaves.map(leaf => leaf.id)).toEqual(other.leaves.map(leaf => leaf.id));
});

test('keeps the axis and existing work stems stable when earlier sessions are added', () => {
  const original = [session('z', 'valid', 'pending'), { ...session('b', 'valid'), workItemId: 'another' }];
  const expanded = [...original, session('a', 'valid', 'pending')];
  const before = makeVineScene(generateMonthlyTree({ ...base, sessions: original }), base);
  const after = makeVineScene(generateMonthlyTree({ ...base, sessions: expanded }), base);
  expect(after.axis).toEqual(before.axis);
  expect(after.stems).toEqual(before.stems);
  expect(after.leaves.map(leaf => leaf.id).sort()).toEqual(['a', 'b', 'z']);
});

test('distinguishes neighbouring Int64 seeds above the JavaScript safe integer limit', () => {
  const scenes = ['9223372036854775806', '9223372036854775807'].map(seed => {
    const identity = { ...base, seed };
    return makeVineScene(generateMonthlyTree({ ...identity, sessions: [session('z', 'valid')] }), identity);
  });
  expect(scenes[0].axis).not.toEqual(scenes[1].axis);
});

test('thickens the vine monotonically with streak while keeping the same axis and leaves', () => {
  const sessions = [session('quality', 'valid')];
  const scenes = [0, 1, 10, 30].map(streak => makeVineScene(generateMonthlyTree({ ...base, streak, sessions }), base));
  for (let index = 1; index < scenes.length; index++) {
    expect(scenes[index].axisWidth).toBeGreaterThan(scenes[index - 1].axisWidth);
    expect(scenes[index].axis).toBe(scenes[0].axis);
    expect(scenes[index].leaves).toEqual(scenes[0].leaves);
  }
  expect(scenes[3].axisWidth).toBeGreaterThan(scenes[0].axisWidth * 1.35);
});

test('derives connected stem and leaf anchors from rewritten turtle segments', () => {
  const sessions = [session('a', 'valid'), session('pending', 'valid', 'pending')];
  const scene = makeVineScene(generateMonthlyTree({ ...base, sessions }), base);
  expect(scene.graph.axis.length).toBeGreaterThan(0);
  expect(scene.graph.shoots.map(shoot => shoot.id).sort()).toEqual(scene.stems.map(stem => stem.id).sort());
  for (const shoot of scene.graph.shoots) {
    const parent = scene.graph.axis.find(edge => edge.id === shoot.parentId);
    expect(parent).toBeDefined();
    expect(shoot.start).toEqual(vinePoint(parent!, shoot.parentT));
  }
  expect(scene.graph.leaves.map(leaf => leaf.id).sort()).toEqual(scene.leaves.map(leaf => leaf.id).sort());
  for (const leaf of scene.leaves) {
    const anchor = scene.graph.leaves.find(item => item.id === leaf.id)!;
    const shoot = scene.graph.shoots.find(item => item.id === anchor.parentId)!;
    expect(leaf.anchor).toEqual(anchor.anchor);
    expect(anchor.anchor).toEqual(vinePoint(shoot, anchor.t));
  }
});

test('keeps the connected main turtle path bounded as growth increases', () => {
  for (const totalCredit of [0, 3600, 18000, 100000, 1000000]) {
    const scene = makeVineScene(generateMonthlyTree({ ...base, totalCredit }), base);
    expect(scene.graph.axis.length).toBeLessThanOrEqual(16);
    scene.graph.axis.forEach((edge, index) => {
      if (index) {
        const previous = scene.graph.axis[index - 1];
        expect(edge.start).toEqual(previous.end);
        expect(edge.start.x - previous.control2.x).toBeCloseTo(edge.control.x - edge.start.x, 8);
        expect(edge.start.y - previous.control2.y).toBeCloseTo(edge.control.y - edge.start.y, 8);
      }
      expect(edge.end.y).toBeLessThan(edge.start.y);
      expect(edge.end.x).toBeGreaterThan(109);
      expect(edge.end.x).toBeLessThan(281);
      expect(edge.control.x).toBeGreaterThanOrEqual(109);
      expect(edge.control.x).toBeLessThanOrEqual(281);
      expect(edge.control2.x).toBeGreaterThanOrEqual(109);
      expect(edge.control2.x).toBeLessThanOrEqual(281);
    });
  }
});

test('adding a work item may rebalance stems deterministically without changing the axis', () => {
  const first = session('z', 'valid');
  const before = makeVineScene(generateMonthlyTree({ ...base, sessions: [first] }), base);
  const after = makeVineScene(generateMonthlyTree({ ...base, sessions: [first, { ...session('a', 'valid'), workItemId: 'a' }] }), base);
  expect(after.axis).toBe(before.axis);
  expect(after).toEqual(makeVineScene(generateMonthlyTree({ ...base, sessions: [first, { ...session('a', 'valid'), workItemId: 'a' }] }), base));
  expect(after.stems.map(stem => stem.workItemId).sort()).toEqual(['a', 'closed']);
});

test('distributes work shoots to both sides of the upright vine', () => {
  const sessions = Array.from({ length: 6 }, (_, i) => ({ ...session(`s${i}`, 'valid'), workItemId: `w${i}` }));
  const input = { ...base, totalCredit: 34200, sessions };
  const graph = makeVineScene(generateMonthlyTree(input), input).graph;
  expect(graph.shoots.filter(shoot => shoot.end.x < shoot.start.x)).toHaveLength(3);
  expect(graph.shoots.filter(shoot => shoot.end.x > shoot.start.x)).toHaveLength(3);
});

test('places a solitary work shoot near the top without reducing growth height', () => {
  const input = { ...base, totalCredit: 34200, sessions: [session('a', 'valid')] };
  const scene = makeVineScene(generateMonthlyTree(input), input);
  const shoot = scene.graph.shoots[0];
  const index = scene.graph.axis.findIndex(edge => edge.id === shoot.parentId);
  expect((index + shoot.parentT) / scene.graph.axis.length).toBeGreaterThanOrEqual(0.75);
  expect((index + shoot.parentT) / scene.graph.axis.length).toBeLessThanOrEqual(0.88);
  expect(scene.height).toBe(186);
});

test('follows the five growth heights with a fixed base and adds a single stake at the third stage', () => {
  const credits = [0, 9000, 28000, 85000, 205000];
  const scenes = credits.map(totalCredit => makeVineScene(generateMonthlyTree({ ...base, totalCredit }), base));
  expect(scenes.map(scene => scene.height)).toEqual([52, 100, 186, 268, 333]);
  expect(scenes.map(scene => scene.graph.axis.length)).toEqual([1, 2, 4, 8, 16]);
  expect(scenes.slice(0, 2).map(scene => scene.frame)).toEqual(['', '']);
  const sprout = scenes[0].graph.axis[0];
  expect(sprout.control.x).toBeLessThan(sprout.start.x);
  expect(sprout.control2.x).toBeGreaterThan(sprout.end.x);
  for (const scene of scenes) {
    expect(scene.graph.axis[0].start).toEqual(scenes[0].graph.axis[0].start);
    expect(scene.graph.axis.at(-1)?.end.y).toBeCloseTo(480 - scene.height);
  }
  for (const scene of scenes.slice(2)) {
    expect(scene.frame).toMatch(/^M 209 480 V \d+$/);
    expect(scene.ties.length).toBeGreaterThan(0);
    for (const tie of scene.tieConnections) {
      const edge = scene.graph.axis.find(item => item.id === tie.edgeId)!;
      expect(tie.point).toEqual(vinePoint(edge, tie.t));
      expect(tie.path).toContain(`M ${tie.point.x}`);
    }
  }
});

test('spreads leaves of separate work items without creating additional sessions', () => {
  const sessions = Array.from({ length: 24 }, (_, i) => ({ ...session(`s${i}`, 'valid'), workItemId: `w${i % 6}` }));
  const input = { ...base, totalCredit: 34200, sessions };
  const scene = makeVineScene(generateMonthlyTree(input), input);
  let collisions = 0;
  for (let i = 0; i < scene.leaves.length; i++) for (let j = i + 1; j < scene.leaves.length; j++) {
    const a = scene.leaves[i], b = scene.leaves[j];
    if (a.workItemId !== b.workItemId && Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) < (a.radius + b.radius) * 0.7) collisions++;
  }
  expect(scene.leaves).toHaveLength(24);
  expect(collisions).toBeLessThanOrEqual(2);
});
