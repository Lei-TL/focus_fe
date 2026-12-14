import { generateMonthlyTree, type MonthlyTreeInput } from '@/domain/monthly-tree-engine';
import { fitSkiaScene, groupNearbyLeaves, makeSkiaScene, skiaCubicPoint, skiaLeafLayers, skiaLeafPath, skiaLeafStemPoint, skiaSpriteFrame, skiaSpriteStemPoint } from './skia-tree-scene';
import { getLeafShape, getScoredSessionTypes, isYoungLeaf, leafOutlinePoints, TREE_LEAF_TYPES } from './skia-leaf-styles';

const input: MonthlyTreeInput = {
  seed: '123', month: '2026-10', asOfLocalDate: '2026-10-31', rulesVersion: 1, totalCredit: 18000, streak: 2,
  sessions: [
    { sessionId: 'valid', workItemId: 'closed', workItemTitle: 'Closed', localDate: '2026-10-01', status: 'valid', qualityScore: 0.8, placement: 'branch', flags: [] },
    { sessionId: 'pending', workItemId: 'open', workItemTitle: 'Open', localDate: '2026-10-02', status: 'valid', qualityScore: 0.3, placement: 'pending', flags: [] },
    { sessionId: 'cancelled', workItemId: 'open', workItemTitle: 'Open', localDate: '2026-10-03', status: 'cancelled', qualityScore: null, placement: 'pending', flags: [] },
    { sessionId: 'unknown', workItemId: 'open', workItemTitle: 'Open', localDate: null, status: 'unknown', qualityScore: null, placement: 'unknown', flags: [] },
  ],
};

function paintedTwigsCross(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }, d: { x: number; y: number }): boolean {
  const orientation = (p: typeof a, q: typeof a, r: typeof a) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const point = (p: typeof a, q: typeof a, t: number) => {
    const rise = Math.min(4, Math.hypot(q.x - p.x, q.y - p.y) * 0.08);
    return { x: p.x * (1 - t) + q.x * t, y: p.y * (1 - t) + q.y * t - 2 * rise * t * (1 - t) };
  };
  for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) {
    const p = point(a, b, i / 20); const q = point(a, b, (i + 1) / 20);
    const r = point(c, d, j / 20); const s = point(c, d, (j + 1) / 20);
    if (orientation(p, q, r) * orientation(p, q, s) < 0 && orientation(r, s, p) * orientation(r, s, q) < 0) return true;
  }
  return false;
}

type Segment = ReturnType<typeof makeSkiaScene>['trunkSpine'];
type Point = { x: number; y: number };
function distanceToCurve(point: Point, segment: Segment) {
  let closest = Infinity;
  for (let step = 0; step <= 2000; step++) {
    const sample = skiaCubicPoint(segment, step / 2000);
    closest = Math.min(closest, Math.hypot(sample.x - point.x, sample.y - point.y));
  }
  return closest;
}
function sceneWithBranches(count: number, credit: number, seed = '123') {
  const sessions = Array.from({ length: count * 6 }, (_, i) => ({
    ...input.sessions[0], sessionId: `structural-${i}`, workItemId: `bough-${i % count}`,
  }));
  return makeSkiaScene(generateMonthlyTree({ ...input, sessions, seed, totalCredit: credit }));
}

describe('Skia preview scene', () => {
  it('groups only nearby leaves of the same work item, placement and status without losing session IDs', () => {
    const scene = makeSkiaScene(generateMonthlyTree(input));
    const groups = groupNearbyLeaves(scene.leaves);
    expect(groups.flat().map(leaf => leaf.id).sort()).toEqual(scene.leaves.map(leaf => leaf.id).sort());
    for (const group of groups) {
      expect(new Set(group.map(leaf => `${leaf.workItemId}:${leaf.placement}:${leaf.kind}`)).size).toBe(1);
    }
  });

  it('shows growth credit through screen size while retaining every real session', () => {
    const sessions = Array.from({ length: 37 }, (_, i) => ({
      ...input.sessions[0], sessionId: `growth-${i}`, workItemId: `work-${i % 4}`,
    }));
    const low = makeSkiaScene(generateMonthlyTree({ ...input, sessions, totalCredit: 0 }));
    const high = makeSkiaScene(generateMonthlyTree({ ...input, sessions, totalCredit: 500000 }));
    const screenHeight = (scene: typeof low) =>
      (scene.trunkSpine.y1 - scene.trunkSpine.y2) * fitSkiaScene(scene.bounds, 311, 360).scale;
    expect(low.leaves).toHaveLength(37);
    expect(high.leaves.map(leaf => leaf.id)).toEqual(low.leaves.map(leaf => leaf.id));
    expect(screenHeight(high)).toBeGreaterThan(screenHeight(low) * 1.3);
  });

  it('gives a one-session sapling a slender stem while preserving the real leaf', () => {
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, totalCredit: 0, sessions: [input.sessions[0]] }));
    const stemLength = Math.hypot(scene.trunkSpine.x2 - scene.trunkSpine.x1, scene.trunkSpine.y2 - scene.trunkSpine.y1);
    expect(scene.trunkSpine.width / stemLength).toBeLessThan(0.15);
    expect(scene.leaves.map(leaf => leaf.id)).toEqual([input.sessions[0].sessionId]);
  });

  it('derives non-interactive canopy pigment from nearby valid leaves only', () => {
    const empty = makeSkiaScene(generateMonthlyTree({ ...input, sessions: [] }));
    const single = makeSkiaScene(generateMonthlyTree({ ...input, sessions: [input.sessions[0]] }));
    expect(empty.pigment).toHaveLength(0);
    expect(single.pigment).toHaveLength(0);
    const scene = sceneWithBranches(4, 18000, '123');
    expect(scene.pigment.length).toBeGreaterThan(0);
    const ids = new Set(scene.leaves.filter(leaf => leaf.kind === 'valid').map(leaf => leaf.id));
    for (const mark of scene.pigment) {
      expect(ids.has(mark.id.split(':pigment:')[0])).toBe(true);
    }
  });

  it('renders a lower quality session as a smaller young leaf of the same type', () => {
    const sessions = [0, 0.95].map((qualityScore, index) => ({
      ...input.sessions[0], sessionId: `quality-${index}`, qualityScore,
    }));
    const qualities = new Map(sessions.map(session => [session.sessionId, session.qualityScore]));
    const types = new Map(sessions.map(session => [session.sessionId, 'Coding']));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions }), types, qualities);
    expect(scene.leaves[0].radius).toBeLessThan(scene.leaves[1].radius);
    expect(isYoungLeaf(scene.leaves[0].quality!)).toBe(true);
    expect(isYoungLeaf(scene.leaves[1].quality!)).toBe(false);
  });

  it('uses each versioned branch and leaf once without creating leaves for unknown sessions', () => {
    const geometry = generateMonthlyTree(input);
    const scene = makeSkiaScene(geometry);
    expect(scene.branches.map((branch) => branch.workItemId)).toEqual(['closed']);
    expect(scene.leaves.map((leaf) => [leaf.id, leaf.placement, leaf.kind])).toEqual([
      ['cancelled', 'pending', 'withered'], ['pending', 'pending', 'valid'], ['valid', 'branch', 'valid'],
    ]);
    expect(scene.scaffold.length).toBeGreaterThan(0);
    expect(scene.scaffold[0].x1).toBe(500);
    expect(scene.pendingStem).not.toBeNull();
    expect(geometry).toEqual(generateMonthlyTree(input));
  });

  it('spreads real work-item branches on both sides of the experimental trunk', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 4 }, (_, i) => ({
      ...input.sessions[0], sessionId: `s${i}`, workItemId: `work${i}`,
    }));
    const geometry = generateMonthlyTree({ ...input, sessions });
    const scene = makeSkiaScene(geometry);
    expect(scene.branches).toHaveLength(4);
    expect(scene.leaves).toHaveLength(4);
    expect(scene.branches.some((branch) => branch.x2 < 450)).toBe(true);
    expect(scene.branches.some((branch) => branch.x2 > 550)).toBe(true);
    expect(scene.leaves.map((leaf) => leaf.id)).toEqual(['s0', 's1', 's2', 's3']);
    expect(scene.scaffold[scene.scaffold.length - 1].y2).toBeLessThan(scene.scaffold[0].y1 - 200);
  });

  it('uses versioned seed-dependent session anchors even for a waiting-only tree', () => {
    const pendingOnly = { ...input, sessions: [input.sessions[1]] };
    const first = makeSkiaScene(generateMonthlyTree(pendingOnly));
    const second = makeSkiaScene(generateMonthlyTree({ ...pendingOnly, seed: '456' }));
    expect(first.leaves).toHaveLength(1);
    expect(second.leaves).toHaveLength(1);
    expect(first.leaves[0].center).not.toEqual(second.leaves[0].center);
  });

  it('attaches a session to an actual terminal shoot belonging to its own bough', () => {
    const scene = makeSkiaScene(generateMonthlyTree(input));
    const branch = scene.branches[0];
    const leaf = scene.leaves.find(item => item.id === 'valid')!;
    const shoot = scene.shoots.find(item => item.workItemId === leaf.workItemId && item.placement === leaf.placement)!;
    expect(distanceToCurve({ x: shoot.x1, y: shoot.y1 }, branch)).toBeLessThan(0.25);
    expect(scene.shoots.some(item => item.workItemId === leaf.workItemId && item.placement === leaf.placement
      && distanceToCurve(leaf.anchor, item) < 0.12)).toBe(true);
    const stem = skiaLeafStemPoint(leaf);
    expect(Math.hypot(leaf.anchor.x - stem.x, leaf.anchor.y - stem.y)).toBeLessThanOrEqual(10.1);
  });

  it('renders a bare base for empty data and remains deterministic when input order changes', () => {
    const empty = makeSkiaScene(generateMonthlyTree({ ...input, totalCredit: 0, sessions: [] }));
    expect(empty.scaffold.length).toBeGreaterThan(0);
    expect(empty.branches).toHaveLength(0);
    expect(empty.leaves).toHaveLength(0);
    expect(makeSkiaScene(generateMonthlyTree(input))).toEqual(
      makeSkiaScene(generateMonthlyTree({ ...input, sessions: [...input.sessions].reverse() })),
    );
  });

  it('preserves every session and work-item branch when a session is added', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 38 }, (_, i) => ({
      ...input.sessions[i % 3], sessionId: `session-${i}`,
    }));
    const first = makeSkiaScene(generateMonthlyTree({ ...input, sessions }));
    const second = makeSkiaScene(generateMonthlyTree({ ...input, sessions: [...sessions, { ...input.sessions[0], sessionId: 'new-session' }] }));
    expect(first.leaves).toHaveLength(38);
    expect(new Set(first.leaves.map((leaf) => leaf.id)).size).toBe(38);
    expect(first.branches).toEqual(second.branches);
    // A shared collision layout may reflow existing leaves, but must not lose them.
    expect(first.leaves.filter((leaf) => leaf.placement === 'pending').map((leaf) => leaf.id)).toEqual(second.leaves.filter((leaf) => leaf.placement === 'pending').map((leaf) => leaf.id));
    expect(first.leaves.some((leaf) => leaf.kind === 'withered')).toBe(true);
    expect(first.leaves.some((leaf) => leaf.placement === 'pending')).toBe(true);
  });

  it('keeps existing branch positions when adding a session changes work-item counts', () => {
    const sessions: MonthlyTreeInput['sessions'] = [
      { ...input.sessions[0], sessionId: 'a-1', workItemId: 'a' },
      { ...input.sessions[0], sessionId: 'b-1', workItemId: 'b' },
      { ...input.sessions[0], sessionId: 'b-2', workItemId: 'b' },
    ];
    const before = makeSkiaScene(generateMonthlyTree({ ...input, totalCredit: 12000, sessions }));
    const after = makeSkiaScene(generateMonthlyTree({ ...input, totalCredit: 12000, sessions: [
      ...sessions, { ...input.sessions[0], sessionId: 'a-2', workItemId: 'a' },
      { ...input.sessions[0], sessionId: 'a-3', workItemId: 'a' },
    ] }));
    for (const branch of before.branches) {
      expect(after.branches.find(item => item.workItemId === branch.workItemId)).toEqual(branch);
    }
  });

  it('fits the complete scene inside both narrow and wide canvas sizes', () => {
    const bounds = makeSkiaScene(generateMonthlyTree(input)).bounds;
    for (const width of [150, 311, 640]) {
      const { scale, translateX, translateY } = fitSkiaScene(bounds, width, 320);
      expect(bounds.minX * scale + translateX).toBeGreaterThanOrEqual(0);
      expect(bounds.maxX * scale + translateX).toBeLessThanOrEqual(width);
      expect(bounds.minY * scale + translateY).toBeGreaterThanOrEqual(0);
      expect(bounds.maxY * scale + translateY).toBeLessThanOrEqual(320);
    }
  });

  it('fits visible leaf outlines, branches, waiting markers and root without invisible growth padding', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 38 }, (_, i) => ({
      ...input.sessions[i < 24 ? 0 : 1], sessionId: `visible-fit-${i}`,
      workItemId: i < 24 ? `closed-${i % 4}` : `open-${i % 2}`, qualityScore: i / 37,
    }));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions }));
    const points: { x: number; y: number }[] = [];
    for (const segment of [scene.trunkSpine, ...scene.visibleGrowthScaffold, ...scene.branches]) {
      for (let step = 0; step <= 30; step++) points.push(skiaCubicPoint(segment, step / 30));
    }
    points.push({ x: 420, y: 921 }, { x: 580, y: 921 });
    for (const leaf of scene.leaves) {
      for (const point of leafOutlinePoints(leaf.taskType, leaf.quality, leaf.radius)) {
        points.push({ x: leaf.center.x + point.x * Math.cos(leaf.angle) - point.y * Math.sin(leaf.angle),
          y: leaf.center.y + point.x * Math.sin(leaf.angle) + point.y * Math.cos(leaf.angle) });
      }
      points.push(leaf.anchor, skiaLeafStemPoint(leaf));
    }
    for (const group of scene.waitingGroups) {
      points.push(group.connector.start, group.connector.end,
        { x: group.marker.x - 12, y: group.marker.y - 12 }, { x: group.marker.x + 12, y: group.marker.y + 12 });
    }
    expect(fitSkiaScene(scene.bounds, 311, 360).scale).toBeLessThanOrEqual(348 / 900);
    for (const width of [150, 311, 640]) {
      const fit = fitSkiaScene(scene.bounds, width, 360);
      for (const point of points) {
        expect(point.x * fit.scale + fit.translateX).toBeGreaterThanOrEqual(1);
        expect(point.x * fit.scale + fit.translateX).toBeLessThanOrEqual(width - 1);
        expect(point.y * fit.scale + fit.translateY).toBeGreaterThanOrEqual(1);
        expect(point.y * fit.scale + fit.translateY).toBeLessThanOrEqual(359);
      }
    }
  });

  it('distributes a dozen leaves of the same work item without hiding most of them', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 12 }, (_, i) => ({
      ...input.sessions[0], sessionId: `dense-${i}`,
    }));
    const leaves = makeSkiaScene(generateMonthlyTree({ ...input, sessions })).leaves;
    let overlaps = 0;
    for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
      const a = leaves[i]; const b = leaves[j];
      if (Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) < (a.radius + b.radius) * 0.7) overlaps++;
    }
    expect(overlaps).toBeLessThanOrEqual(2);
  });

  it('expands the experimental L-system trunk with level while keeping only data-backed branches', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 4 }, (_, i) => ({
      ...input.sessions[0], sessionId: `g${i}`, workItemId: `g-work${i}`,
    }));
    const low = makeSkiaScene(generateMonthlyTree({ ...input, totalCredit: 0, sessions }));
    const high = makeSkiaScene(generateMonthlyTree({ ...input, totalCredit: 1e9, sessions }));
    expect(high.scaffold.length).toBeGreaterThan(low.scaffold.length);
    expect(high.branches.map((branch) => branch.workItemId)).toEqual(['g-work0', 'g-work1', 'g-work2', 'g-work3']);
    for (let i = 1; i < high.scaffold.length; i++) {
      expect(high.scaffold[i].y1).toBeCloseTo(high.scaffold[i - 1].y2);
    }
  });

  it('keeps a continuous upright trunk with a gentle natural curve', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 4 }, (_, i) => ({
      ...input.sessions[0], sessionId: `bent-${i}`, workItemId: `bent-work-${i}`,
    }));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, totalCredit: 18000, sessions }));
    const spine = scene.trunkSpine;
    expect(Math.abs(spine.x2 - spine.x1)).toBeLessThan(12);
    expect(Math.abs(spine.control1.x - spine.x1)).toBeLessThan(20);
    expect(Math.abs(spine.control2.x - spine.x1)).toBeLessThan(20);
    const middle = { x: (spine.x1 + 3 * spine.control1.x + 3 * spine.control2.x + spine.x2) / 8,
      y: (spine.y1 + 3 * spine.control1.y + 3 * spine.control2.y + spine.y2) / 8 };
    expect(scene.scaffold.some((segment) => Math.hypot(segment.x2 - middle.x, segment.y2 - middle.y) < 0.001)).toBe(true);
  });

  it('grows a bounded upper leader from earned credit and preserves four lateral boughs', () => {
    const low = sceneWithBranches(4, 0);
    const high = sceneWithBranches(4, 1e9);
    expect(low.growthScaffold).toHaveLength(0);
    expect(high.growthScaffold.length).toBeGreaterThan(0);
    expect(high.growthScaffold.length).toBeLessThanOrEqual(8);
    expect(high.branches.map(b => b.workItemId)).toEqual(low.branches.map(b => b.workItemId));
    const leader = high.growthScaffold[0];
    expect([leader.x1, leader.y1, leader.width]).toEqual([high.trunkSpine.x2, high.trunkSpine.y2, high.trunkSpine.endWidth]);
    expect(leader.y2).toBeLessThan(leader.y1);
  });

  it('keeps every visible segment connected to earlier wood across seeds and levels', () => {
    for (const seed of ['1', '7', '123', '-456', '75555']) {
      for (const credit of [0, 18000, 1e9]) {
        const scene = sceneWithBranches(5, credit, seed);
        const connected = [scene.trunkSpine];
        const structure = [...scene.visibleGrowthScaffold, ...scene.branches, ...scene.shoots];
        for (const segment of structure) {
          const junction = { x: segment.x1, y: segment.y1 };
          expect(connected.some(parent => distanceToCurve(junction, parent) < 0.5)).toBe(true);
          connected.push(segment);
        }
      }
    }
  });

  it('creates secondary wood only for the work items it supports', () => {
    const scene = sceneWithBranches(4, 1e9);
    for (const shoot of scene.shoots) {
      expect(scene.leaves.some(l => l.placement === shoot.placement && l.workItemId === shoot.workItemId)).toBe(true);
    }
    expect(scene.leaves).toHaveLength(24);
    expect(scene.branches).toHaveLength(4);
  });

  it('shows neutral growth from credit even when every work item is waiting', () => {
    const sessions: MonthlyTreeInput['sessions'] = [{ ...input.sessions[1], sessionId: 'only-pending' }];
    const low = makeSkiaScene(generateMonthlyTree({ ...input, totalCredit: 0, sessions }));
    const high = makeSkiaScene(generateMonthlyTree({ ...input, totalCredit: 1e9, sessions }));
    expect(low.visibleGrowthScaffold).toHaveLength(0);
    expect(high.visibleGrowthScaffold.length).toBeGreaterThan(0);
    expect(high.visibleGrowthScaffold.length).toBeLessThanOrEqual(8);
    expect(high.branches).toHaveLength(0);
    expect(high.leaves.map((leaf) => leaf.id)).toEqual(['only-pending']);
  });

  it('retains a dominant taper, four staggered junctions and an open space between the low forks', () => {
    const scene = sceneWithBranches(4, 18000);
    const [left, right, upperLeft, upperRight] = scene.branches;
    for (const segment of [scene.trunkSpine, ...scene.growthScaffold, ...scene.branches, ...scene.shoots]) {
      expect(segment.endWidth).toBeGreaterThan(0);
      expect(segment.endWidth).toBeLessThan(segment.width);
    }
    expect(left.y1 - right.y1).toBeGreaterThan(75);
    expect(right.y1 - upperLeft.y1).toBeGreaterThan(65);
    expect(upperLeft.y1 - upperRight.y1).toBeGreaterThan(20);
    expect(right.x2).toBeGreaterThan(scene.trunkSpine.x1 + 100);
    expect(left.x2).toBeLessThan(scene.trunkSpine.x1 - 100);
    expect(left.width).toBeGreaterThan(upperRight.width * 2);
  });

  it('continues the main leader upward from the trunk and gives lateral forks distinct directions', () => {
    const { trunkSpine, growthScaffold, branches } = sceneWithBranches(4, 18000);
    const leader = growthScaffold[0];
    const x = trunkSpine.x2 - trunkSpine.control2.x;
    const y = trunkSpine.y2 - trunkSpine.control2.y;
    const dx = leader.control1.x - leader.x1;
    const dy = leader.control1.y - leader.y1;
    expect((x * dx + y * dy) / (Math.hypot(x, y) * Math.hypot(dx, dy))).toBeGreaterThan(0.98);
    expect(branches[0].control1.x).toBeLessThan(branches[0].x1);
    expect(branches[1].control1.x).toBeGreaterThan(branches[1].x1);
  });

  it('keeps the trunk upright and upper branches joined to the leader', () => {
    const { trunkSpine, growthScaffold, branches } = sceneWithBranches(4, 18000);
    expect(Math.abs(skiaCubicPoint(trunkSpine, 0.23).x - trunkSpine.x1)).toBeLessThan(15);
    expect(Math.abs(trunkSpine.x2 - trunkSpine.x1)).toBeLessThan(12);
    for (const upper of branches.slice(2)) {
      expect(upper.y1).toBeLessThan(trunkSpine.y2);
      expect(distanceToCurve({ x: upper.x1, y: upper.y1 }, growthScaffold[0])).toBeLessThan(0.3);
    }
  });

  it('groups waiting leaves by work item in distinct regions connected to the trunk', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 8 }, (_, i) => ({
      ...input.sessions[1], sessionId: `pending-${i}`, workItemId: i < 4 ? 'open-a' : 'open-b',
    }));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions }));
    const a = scene.leaves.filter((leaf) => leaf.workItemId === 'open-a');
    const b = scene.leaves.filter((leaf) => leaf.workItemId === 'open-b');
    expect(a).toHaveLength(4);
    expect(b).toHaveLength(4);
    expect(scene.waitingGroups.map((group) => group.id)).toEqual(['open-a', 'open-b']);
    for (const group of scene.waitingGroups) {
      const members = scene.leaves.filter((leaf) => leaf.workItemId === group.id && leaf.placement === 'pending');
      expect(group.y).toBeGreaterThan(Math.max(...members.map((leaf) => leaf.center.y + leaf.radius)));
      expect(group.minX).toBeLessThanOrEqual(Math.min(...members.map((leaf) => leaf.center.x)));
      expect(group.maxX).toBeGreaterThanOrEqual(Math.max(...members.map((leaf) => leaf.center.x)));
      const distanceToSpine = Math.min(...Array.from({ length: 10001 }, (_, i) => {
        const point = skiaCubicPoint(scene.trunkSpine, i / 10000);
        return Math.hypot(point.x - group.connector.start.x, point.y - group.connector.start.y);
      }));
      expect(distanceToSpine).toBeLessThan(0.1);
      expect(group.connector.end).toEqual({ x: group.support.x2, y: group.support.y2 });
      expect(Math.max(...members.map((leaf) => leaf.center.y + leaf.radius))).toBeLessThanOrEqual(scene.scaffold[0].y1 - 45);
    }
    expect(Math.max(...a.map((leaf) => leaf.center.x))).toBeLessThan(Math.min(...b.map((leaf) => leaf.center.x)));
    const waitingDistance = Math.min(...Array.from({ length: 10001 }, (_, i) => {
      const point = skiaCubicPoint(scene.trunkSpine, i / 10000);
      return Math.hypot(point.x - scene.pendingStem!.x1, point.y - scene.pendingStem!.y1);
    }));
    expect(waitingDistance).toBeLessThan(0.1);
    expect(scene.pendingStem?.y1).toBeLessThanOrEqual(scene.scaffold[0].y1);
  });

  it('gives cancelled leaves a distinct silhouette in addition to a different colour', () => {
    const leaf = makeSkiaScene(generateMonthlyTree(input)).leaves.find((entry) => entry.kind === 'withered')!;
    expect(skiaLeafPath(leaf)).not.toBe(skiaLeafPath({ ...leaf, kind: 'valid' }));
  });

  it('draws every twig before every leaf so later twigs cannot cut across foreground leaves', () => {
    const scene = makeSkiaScene(generateMonthlyTree(input));
    const layers = skiaLeafLayers(scene.leaves);
    const firstLeaf = layers.findIndex((item) => item.kind === 'leaf');
    const lastTwig = layers.map((item) => item.kind).lastIndexOf('twig');
    expect(lastTwig).toBeGreaterThanOrEqual(0);
    expect(lastTwig).toBeLessThan(firstLeaf);
    expect(layers.filter((item) => item.kind === 'leaf')).toHaveLength(scene.leaves.length);
  });

  it('attaches the twig to the rotated sprite stem rather than its centre', () => {
    const leaf = makeSkiaScene(generateMonthlyTree(input)).leaves.find((entry) => entry.id === 'valid')!;
    const horizontal = { ...leaf, center: { x: 100, y: 200 }, radius: 40, angle: 0 };
    const tip = skiaSpriteStemPoint(horizontal);
    expect(tip.x).toBeLessThan(100 - 40);
    expect(Math.abs(tip.y - 200)).toBeLessThan(4);
    const vertical = skiaSpriteStemPoint({ ...horizontal, angle: Math.PI / 2 });
    expect(vertical.y).toBeLessThan(200 - 40);
    expect(Math.abs(vertical.x - 100)).toBeLessThan(4);
  });

  it('aligns each sprite variant by its own source stem and tip and preserves variety', () => {
    const sources = [
      { x: 367, y: 930 }, { x: 490, y: 850 }, { x: 410, y: 887 },
    ];
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions: Array.from({ length: 12 }, (_, i) => ({ ...input.sessions[0], sessionId: `variant-${i}` })) }));
    expect(new Set(scene.leaves.map((leaf) => leaf.spriteVariant)).size).toBeGreaterThan(1);
    for (let variant = 0; variant < 3; variant++) {
      const leaf = { ...scene.leaves[0], center: { x: 100, y: 200 }, radius: 40, angle: 0 };
      const frame = skiaSpriteFrame(leaf, variant);
      const pixelX = frame.x + sources[variant].x * frame.width / 1536;
      const pixelY = frame.y + sources[variant].y * frame.height / 1024;
      const shape = getLeafShape(leaf.taskType, leaf.quality);
      const relative = frame.rotation - leaf.angle;
      const axisX = (pixelX * Math.cos(relative) - pixelY * Math.sin(relative)) * shape.aspect;
      const axisY = (pixelX * Math.sin(relative) + pixelY * Math.cos(relative)) * shape.crossAspect;
      const actualX = leaf.center.x + axisX * Math.cos(leaf.angle) - axisY * Math.sin(leaf.angle);
      const actualY = leaf.center.y + axisX * Math.sin(leaf.angle) + axisY * Math.cos(leaf.angle);
      const stem = skiaSpriteStemPoint(leaf, variant);
      expect(actualX).toBeCloseTo(stem.x, 5);
      expect(actualY).toBeCloseTo(stem.y, 5);
      expect(stem.x).toBeCloseTo(leaf.center.x - 1.3 * leaf.radius * shape.aspect * Math.sqrt(0.278007 / [0.278007, 0.497001, 0.242823][variant]), 5);
      expect(stem.y).toBeCloseTo(leaf.center.y, 5);
    }
  });

  it('keeps the same quality-to-size relationship in the branch and waiting area', () => {
    const first = { ...input.sessions[0], sessionId: 'attached', qualityScore: 0.6 };
    const waiting = { ...first, sessionId: 'waiting', placement: 'pending' as const };
    const leaves = makeSkiaScene(generateMonthlyTree({ ...input, sessions: [first, waiting] })).leaves;
    expect(leaves.find((leaf) => leaf.id === 'attached')?.radius).toBe(leaves.find((leaf) => leaf.id === 'waiting')?.radius);
  });

  it('uses the historical type of each session even when their work item has changed', () => {
    const source = { items: [{ type: 'Coding', sessions: [
      { id: 'old-type', taskType: 'Analysis' }, { id: 'new-type', taskType: 'Design' }, { id: 'unknown-type', taskType: null },
    ] }] };
    const sessions: MonthlyTreeInput['sessions'] = source.items[0].sessions.map((session) => ({
      ...input.sessions[0], sessionId: session.id, workItemId: 'same-work-item',
    }));
    const leaves = makeSkiaScene(generateMonthlyTree({ ...input, sessions }), getScoredSessionTypes(source)).leaves;
    expect(leaves.find((leaf) => leaf.id === 'old-type')?.taskType).toBe('Analysis');
    expect(leaves.find((leaf) => leaf.id === 'new-type')?.taskType).toBe('Design');
    expect(leaves.find((leaf) => leaf.id === 'unknown-type')?.taskType).toBeNull();
  });

  it('makes quality meaningfully distinguishable while keeping a visible, bounded zero-quality leaf', () => {
    const sessions = [0, 0.72, 0.97, 1].map((qualityScore) => ({
      ...input.sessions[0], sessionId: `quality-${qualityScore}`, qualityScore,
    }));
    const leaves = makeSkiaScene(generateMonthlyTree({ ...input, sessions })).leaves;
    const radius = (quality: number) => leaves.find((leaf) => leaf.id === `quality-${quality}`)!.radius;
    expect(radius(0)).toBeGreaterThan(0);
    expect(radius(0)).toBeLessThan(radius(0.72));
    // Area corresponds more closely to visible leaf size than one axis.
    expect((radius(0.97) / radius(0.72)) ** 2).toBeGreaterThanOrEqual(1.25);
    expect(radius(1)).toBeGreaterThan(radius(0.97));
    expect(radius(1)).toBeLessThanOrEqual(63);
  });

  it('makes each quarter of the quality scale visibly larger for the same leaf style', () => {
    const scores = [0, 0.25, 0.5, 0.75, 1];
    const sessions: MonthlyTreeInput['sessions'] = scores.map((qualityScore, index) => ({
      ...input.sessions[0], sessionId: `visible-size-${index}`, qualityScore,
    }));
    const leaves = makeSkiaScene(generateMonthlyTree({ ...input, sessions })).leaves;
    const radii = scores.map((_, index) => leaves.find((leaf) => leaf.id === `visible-size-${index}`)!.radius);
    for (let index = 1; index < radii.length; index++) expect(radii[index] / radii[index - 1]).toBeGreaterThanOrEqual(1.1);
  });

  it('uses a young sprite for low quality and a mature sprite for higher quality in both placements', () => {
    const scores = [0, 0.25, 0.49, 0.5, 0.66, 0.67, 0.75, 1];
    const sessions: MonthlyTreeInput['sessions'] = scores.flatMap((qualityScore) => [
      { ...input.sessions[0], sessionId: `branch-maturity-${qualityScore}`, qualityScore },
      { ...input.sessions[1], sessionId: `waiting-maturity-${qualityScore}`, qualityScore },
    ]);
    sessions.push({ ...input.sessions[2], sessionId: 'withered-maturity' });
    sessions.push({ ...input.sessions[3], sessionId: 'unknown-maturity' });
    const leaves = makeSkiaScene(generateMonthlyTree({ ...input, sessions })).leaves;
    for (const quality of scores) {
      const a = leaves.find((leaf) => leaf.id === `branch-maturity-${quality}`)!;
      const b = leaves.find((leaf) => leaf.id === `waiting-maturity-${quality}`)!;
      expect(a.quality).toBeCloseTo(quality, 4);
      expect(b.quality).toBeCloseTo(quality, 4);
      expect(a.radius).toBe(b.radius);
      expect(a.spriteVariant === 3).toBe(isYoungLeaf(quality));
      expect(b.spriteVariant === 3).toBe(isYoungLeaf(quality));
    }
    expect(leaves.find((leaf) => leaf.id === 'withered-maturity')?.quality).toBeNull();
    expect(leaves.some((leaf) => leaf.id === 'unknown-maturity')).toBe(false);
    const young = leaves.find((leaf) => leaf.id === 'branch-maturity-0')!;
    const mature = leaves.find((leaf) => leaf.id === 'branch-maturity-1')!;
    expect(skiaLeafPath({ ...young, center: { x: 0, y: 0 }, radius: 30, angle: 0 })).not.toBe(
      skiaLeafPath({ ...mature, center: { x: 0, y: 0 }, radius: 30, angle: 0, id: young.id }),
    );
  });

  it('uses the exact scored quality around the maturity boundary rather than rounded geometry', () => {
    const scores = [0.66664, 0.66666, 0.66668];
    const sessions: MonthlyTreeInput['sessions'] = scores.map((qualityScore, index) => ({
      ...input.sessions[0], sessionId: `precise-${index}`, qualityScore,
    }));
    const qualities = new Map(sessions.map((session) => [session.sessionId, session.qualityScore]));
    const leaves = makeSkiaScene(generateMonthlyTree({ ...input, sessions }), new Map(), qualities).leaves;
    expect(leaves.map((leaf) => leaf.quality)).toEqual(scores);
    expect(leaves.map((leaf) => leaf.spriteVariant === 3)).toEqual([true, true, false]);
  });

  it('preserves visible ordered quality sizes through sprite scaling and canvas fit', () => {
    const scores = [0, 0.25, 0.5, 0.75, 1];
    const sessions: MonthlyTreeInput['sessions'] = scores.map((qualityScore) => ({
      ...input.sessions[0], sessionId: `size-${qualityScore}`, qualityScore,
    }));
    sessions.push({ ...input.sessions[3], sessionId: 'unknown-is-not-zero' });
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions }));
    const fit = fitSkiaScene(scene.bounds, 311, 360);
    expect(scene.leaves).toHaveLength(scores.length);
    expect(scene.leaves.some((leaf) => leaf.id === 'unknown-is-not-zero')).toBe(false);
    const projectedLengths = scores.map((score) => {
      const leaf = scene.leaves.find((item) => item.id === `size-${score}`)!;
      expect(leaf.placement).toBe('branch');
      const stem = skiaSpriteStemPoint(leaf, 0);
      return 2 * Math.hypot(stem.x - leaf.center.x, stem.y - leaf.center.y) * fit.scale;
    });
    expect(projectedLengths[0]).toBeGreaterThan(0);
    for (let index = 1; index < projectedLengths.length; index++) {
      expect(projectedLengths[index]).toBeGreaterThan(projectedLengths[index - 1]);
    }
    expect(projectedLengths[4]).toBeLessThan(311);
  });

  it('normalizes the visible sprite area across variants and preserves quality order after fit', () => {
    // Measured alpha > 200 area normalized by each source sprite's stem-to-tip axis².
    const alphaAreaByAxis = [0.278007, 0.497001, 0.242823, 0.360392];
    const scores = [0, 0.25, 0.5, 0.75, 1];
    const sessions: MonthlyTreeInput['sessions'] = scores.map((qualityScore) => ({
      ...input.sessions[0], sessionId: `area-${qualityScore}`, qualityScore,
    }));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions }));
    const fit = fitSkiaScene(scene.bounds, 311, 360);
    const areas = scores.map((score) => {
      const leaf = scene.leaves.find((item) => item.id === `area-${score}`)!;
      return alphaAreaByAxis.map((alphaArea, variant) => {
        const stem = skiaSpriteStemPoint(leaf, variant);
        const axis = 2 * Math.hypot(stem.x - leaf.center.x, stem.y - leaf.center.y) * fit.scale;
        return alphaArea * axis * axis;
      });
    });
    for (const sizes of areas) expect(Math.max(...sizes) / Math.min(...sizes)).toBeLessThan(1.03);
    for (let i = 1; i < areas.length; i++) expect(Math.min(...areas[i])).toBeGreaterThan(Math.max(...areas[i - 1]));
    expect(Math.min(...areas[0])).toBeGreaterThan(0);
  });

  it('keeps quality area ordered across all historical types and sprite variants', () => {
    const alphaAreaByAxis = [0.278007, 0.497001, 0.242823, 0.360392];
    const scores = [0, 0.25, 0.49, 0.5, 0.66, 0.67, 0.75, 1];
    const sessions: MonthlyTreeInput['sessions'] = scores.map((qualityScore) => ({
      ...input.sessions[0], sessionId: `typed-${qualityScore}`, qualityScore,
    }));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions }), new Map([['typed-0', 'Analysis'], ['typed-0.25', 'Design']]));
    expect(scene.leaves.find((leaf) => leaf.id === 'typed-0')?.taskType).toBe('Analysis');
    expect(scene.leaves.find((leaf) => leaf.id === 'typed-0.25')?.taskType).toBe('Design');
    expect(scene.leaves.find((leaf) => leaf.id === 'typed-0.5')?.taskType).toBeNull();
    const fit = fitSkiaScene(scene.bounds, 311, 360);
    const groups = scores.map((quality) => {
      const source = scene.leaves.find((leaf) => leaf.id === `typed-${quality}`)!;
      const variants = isYoungLeaf(quality) ? [3] : [0, 1, 2];
      return [...TREE_LEAF_TYPES, null].flatMap((taskType) => variants.map((variant) => {
        const leaf = { ...source, taskType }; const shape = getLeafShape(taskType, quality);
        const stem = skiaSpriteStemPoint(leaf, variant);
        const stretchedAxis = 2 * Math.hypot(stem.x - leaf.center.x, stem.y - leaf.center.y) * fit.scale;
        return alphaAreaByAxis[variant] * stretchedAxis ** 2 * shape.crossAspect / shape.aspect;
      }));
    });
    for (const group of groups) expect(Math.max(...group) / Math.min(...group)).toBeLessThan(1.03);
    for (let i = 1; i < groups.length; i++) expect(Math.min(...groups[i])).toBeGreaterThan(Math.max(...groups[i - 1]));
  });

  it('keeps a scored zero-quality leaf readable on a 390-pixel viewport', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 38 }, (_, i) => ({
      ...input.sessions[i < 24 ? 0 : 1], sessionId: `mobile-${i}`,
      workItemId: i < 24 ? `closed-${i % 4}` : `open-${i % 2}`, qualityScore: i === 0 ? 0 : 0.75,
    }));
    const types = new Map(sessions.map((session, index) => [session.sessionId, index === 0 ? 'Design' : TREE_LEAF_TYPES[index % TREE_LEAF_TYPES.length]]));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions }), types);
    const leaf = scene.leaves.find((item) => item.id === 'mobile-0')!;
    const fit = fitSkiaScene(scene.bounds, 311, 360);
    const stem = skiaLeafStemPoint(leaf);
    const axisInPixels = 2 * Math.hypot(stem.x - leaf.center.x, stem.y - leaf.center.y) * fit.scale;
    // A young blade remains visible without growing into an oversized crown marker.
    expect(axisInPixels).toBeGreaterThanOrEqual(10);
    expect(axisInPixels).toBeLessThan(23);
  });

  it('reduces dense foliage uniformly while preserving each session and quality order', () => {
    const scores = [0, 0.25, 0.5, 0.75, 1];
    const core = scores.map((qualityScore, index) => ({
      ...input.sessions[index % 2], sessionId: `density-${qualityScore}`, qualityScore,
    }));
    const more = Array.from({ length: 33 }, (_, index) => ({
      ...input.sessions[index % 2], sessionId: `density-extra-${index}`, qualityScore: 0.75,
    }));
    const sparse = makeSkiaScene(generateMonthlyTree({ ...input, sessions: core }));
    const dense = makeSkiaScene(generateMonthlyTree({ ...input, sessions: [...core, ...more] }));
    expect(dense.leaves).toHaveLength(38);
    const ratios = scores.map((score) => dense.leaves.find((leaf) => leaf.id === `density-${score}`)!.radius /
      sparse.leaves.find((leaf) => leaf.id === `density-${score}`)!.radius);
    expect(ratios[0]).toBeLessThan(1);
    for (const ratio of ratios) expect(ratio).toBeCloseTo(ratios[0], 4);
    const radii = scores.map((score) => dense.leaves.find((leaf) => leaf.id === `density-${score}`)!.radius);
    for (let index = 1; index < radii.length; index++) expect(radii[index]).toBeGreaterThan(radii[index - 1]);
  });

  it('attaches each waiting leaf to its work-item waiting guide connected to the trunk', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 12 }, (_, index) => ({
      ...input.sessions[1], sessionId: `guide-${index}`, workItemId: `waiting-${index % 2}`,
    }));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions }));
    expect(scene.branches).toHaveLength(0);
    expect(scene.waitingGroups).toHaveLength(2);
    for (const group of scene.waitingGroups) {
      const anchorDistances = Array.from({ length: 10001 }, (_, i) => {
        const point = skiaCubicPoint(scene.trunkSpine, i / 10000);
        return Math.hypot(point.x - group.support.x1, point.y - group.support.y1);
      });
      expect(Math.min(...anchorDistances)).toBeLessThan(0.1);
      for (const leaf of scene.leaves.filter((item) => item.workItemId === group.id)) {
        const shoots = scene.shoots.filter(shoot => shoot.workItemId === group.id && shoot.placement === 'pending');
        expect(shoots.some(shoot => distanceToCurve(leaf.anchor, shoot) < 0.25)).toBe(true);
        expect(Math.hypot(leaf.anchor.x - skiaLeafStemPoint(leaf).x, leaf.anchor.y - skiaLeafStemPoint(leaf).y)).toBeLessThan(70);
      }
    }
  });

  it('raises waiting guides into the crown and varies leaf inclinations without losing twigs', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 12 }, (_, index) => ({
      ...input.sessions[1], sessionId: `raised-${index}`, workItemId: `waiting-${index % 2}`,
    }));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions }));
    const layers = skiaLeafLayers(scene.leaves);
    expect(layers.filter((layer) => layer.kind === 'twig')).toHaveLength(scene.leaves.length);
    for (const group of scene.waitingGroups) {
      expect(group.support.y2).toBeLessThan(group.support.y1 - 60);
      const leaves = scene.leaves.filter((leaf) => leaf.workItemId === group.id);
      expect(Math.max(...leaves.map(l => Math.cos(l.angle))) - Math.min(...leaves.map(l => Math.cos(l.angle)))).toBeGreaterThan(0.6);
      expect(distanceToCurve(group.marker, group.support)).toBeLessThan(0.2);
    }
  });

  it('uses multiple leaf silhouettes without adding data leaves or a false canopy for sparse data', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 9 }, (_, i) => ({
      ...input.sessions[0], sessionId: `shape-${i}`,
    }));
    const dense = makeSkiaScene(generateMonthlyTree({ ...input, sessions }));
    expect(dense.leaves).toHaveLength(9);
    expect(dense.canopies).toHaveLength(1);
    const samePose = { ...dense.leaves[0], anchor: { x: 0, y: 0 }, center: { x: 0, y: 0 }, angle: 0, radius: 30 };
    const shapes = new Set(TREE_LEAF_TYPES.map((taskType) => skiaLeafPath({ ...samePose, taskType })));
    expect(shapes.size).toBe(9);
    const sparse = makeSkiaScene(generateMonthlyTree({ ...input, sessions: sessions.slice(0, 2) }));
    expect(sparse.leaves).toHaveLength(2);
    expect(sparse.canopies).toHaveLength(0);
  });

  it('limits severe overlaps even between different work-item branches', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 20 }, (_, i) => ({
      ...input.sessions[0], sessionId: `cross-${i}`, workItemId: `work-${i % 4}`,
    }));
    const leaves = makeSkiaScene(generateMonthlyTree({ ...input, sessions })).leaves;
    let overlaps = 0;
    for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
      const a = leaves[i]; const b = leaves[j];
      if (a.workItemId !== b.workItemId && Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) < (a.radius + b.radius) * 0.7) overlaps++;
    }
    expect(overlaps).toBeLessThanOrEqual(3);
  });

  it('keeps waiting leaves distinct from branch leaves and limits real sprite twigs', () => {
    const branchSessions: MonthlyTreeInput['sessions'] = Array.from({ length: 24 }, (_, i) => ({
      ...input.sessions[0], sessionId: `branch-${i}`, workItemId: `branch-work-${i % 4}`, qualityScore: 0.8,
    }));
    const waitingSessions: MonthlyTreeInput['sessions'] = Array.from({ length: 14 }, (_, i) => ({
      ...input.sessions[1], sessionId: `waiting-${i}`, workItemId: `waiting-work-${i % 2}`, qualityScore: 0.8,
    }));
    const scene = makeSkiaScene(generateMonthlyTree({ ...input, sessions: [...branchSessions, ...waitingSessions] }));
    let crossOverlap = 0;
    for (let i = 0; i < scene.leaves.length; i++) for (let j = i + 1; j < scene.leaves.length; j++) {
      const a = scene.leaves[i]; const b = scene.leaves[j];
      if (a.placement !== b.placement && Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) < (a.radius + b.radius) * 0.7) crossOverlap++;
    }
    expect(crossOverlap).toBeLessThanOrEqual(5);
    for (const leaf of scene.leaves.filter((item) => item.placement === 'branch')) {
      const stem = skiaLeafStemPoint(leaf);
      expect(Math.hypot(stem.x - leaf.anchor.x, stem.y - leaf.anchor.y)).toBeLessThanOrEqual(60);
    }
    const branches = scene.leaves.filter((leaf) => leaf.placement === 'branch');
    let crossed = 0;
    for (let i = 0; i < branches.length; i++) for (let j = i + 1; j < branches.length; j++) {
      const a = branches[i]; const b = branches[j];
      const aEnd = skiaLeafStemPoint(a); const bEnd = skiaLeafStemPoint(b);
      if (paintedTwigsCross(a.anchor, aEnd, b.anchor, bEnd)) crossed++;
    }
    expect(crossed).toBe(0);
  });

  it('avoids crossing painted quadratic twigs across seeded scenes', () => {
    const sessions: MonthlyTreeInput['sessions'] = Array.from({ length: 24 }, (_, i) => ({
      ...input.sessions[0], sessionId: `cross-stem-${i}`, workItemId: `cross-stem-work-${i % 4}`,
    }));
    for (const seed of ['1', '2', '3', '123', '456']) {
      const leaves = makeSkiaScene(generateMonthlyTree({ ...input, seed, sessions })).leaves;
      let crossed = 0;
      for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) {
        const a = leaves[i]; const b = leaves[j];
        const aEnd = skiaLeafStemPoint(a); const bEnd = skiaLeafStemPoint(b);
        if (paintedTwigsCross(a.anchor, aEnd, b.anchor, bEnd)) crossed++;
      }
      expect(crossed).toBe(0);
    }
  });

  it('balances foliage on both sides of an upright crown across seeds', () => {
    for (const seed of ['1', '2', '11', '123', '-333', '999999']) {
      const scene = sceneWithBranches(4, 18000, seed);
      const mean = (id: string) => {
        const leaves = scene.leaves.filter(l => l.workItemId === id);
        return { x: leaves.reduce((sum, l) => sum + l.center.x, 0) / leaves.length,
          y: leaves.reduce((sum, l) => sum + l.center.y, 0) / leaves.length };
      };
      const [left, right, upperLeft, upperRight] = scene.branches.map(b => mean(b.workItemId));
      expect(left.x).toBeLessThan(scene.trunkSpine.x1);
      expect(right.x).toBeGreaterThan(scene.trunkSpine.x2);
      expect(upperLeft.x).toBeLessThan(scene.trunkSpine.x1);
      expect(upperRight.x).toBeGreaterThan(scene.trunkSpine.x1);
      expect(upperRight.y + 90).toBeLessThan(right.y);
      expect(upperLeft.y + 70).toBeLessThan(left.y);
      const gaps: number[] = [];
      scene.leaves.forEach((a, i) => {
        for (const b of scene.leaves.slice(i + 1)) gaps.push(Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) / (a.radius + b.radius));
      });
      expect(gaps.filter(gap => gap < 0.70).length).toBeLessThanOrEqual(2);
    }
  });

});
