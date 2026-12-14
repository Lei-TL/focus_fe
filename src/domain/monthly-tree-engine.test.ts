import { generateMonthlyTree, type MonthlyTreeInput } from './monthly-tree-engine';

const base: MonthlyTreeInput = {
  seed: '-9223372036854775808', rulesVersion: 1, month: '2026-11',
  asOfLocalDate: '2026-11-26', totalCredit: 1000, streak: 2,
  sessions: [
    { sessionId: 'a', workItemId: 'work', workItemTitle: 'Task', localDate: '2026-11-01', status: 'valid', qualityScore: 0.8, placement: 'branch', flags: [] },
    { sessionId: 'b', workItemId: 'work', workItemTitle: 'Task', localDate: '2026-11-02', status: 'valid', qualityScore: 0, placement: 'pending', flags: [] },
    { sessionId: 'c', workItemId: 'work', workItemTitle: 'Task', localDate: '2026-11-03', status: 'cancelled', qualityScore: null, placement: 'pending', flags: [] },
    { sessionId: 'd', workItemId: 'work', workItemTitle: 'Task', localDate: '2026-11-04', status: 'unknown', qualityScore: null, placement: 'unknown', flags: [] },
  ],
};

describe('monthly tree engine', () => {
  it('is deterministic and insensitive to input order with lossless Int64 seed', () => {
    const a = generateMonthlyTree(base);
    expect(generateMonthlyTree({...base, sessions: [...base.sessions].reverse()})).toEqual(a);
    expect(generateMonthlyTree({...base, seed: '9223372036854775807'})).not.toEqual(a);
  });

  it('keeps attached and pending leaves of the same work item distinct without creating unknown leaves', () => {
    const result = generateMonthlyTree(base);
    expect(result.branches.some(branch => branch.workItemId === 'work')).toBe(true);
    expect(result.leaves.map(leaf => [leaf.sessionId, leaf.placement, leaf.kind])).toEqual([
      ['a', 'branch', 'valid'], ['b', 'pending', 'valid'], ['c', 'pending', 'withered'],
    ]);
    expect(result.leaves.find(leaf => leaf.sessionId === 'b')?.size).toBeGreaterThan(0);
    expect(result.unknownSessionIds).toEqual(['d']);
  });

  it('uses credit for bounded levels and caps complexity', () => {
    expect(generateMonthlyTree({...base, totalCredit: 0}).levels).toBe(1);
    expect(generateMonthlyTree({...base, totalCredit: Number.MAX_VALUE}).levels).toBeLessThanOrEqual(5);
    expect(generateMonthlyTree({...base, totalCredit: Number.MAX_VALUE}).scaffold.length).toBeLessThanOrEqual(63);
  });

  it('groups dense data without losing session identities', () => {
    const sessions = Array.from({length: 1000}, (_, i) => ({...base.sessions[0], sessionId: `s${i}`}));
    const result = generateMonthlyTree({...base, sessions});
    expect(result.leaves.length + result.groups.length).toBeLessThanOrEqual(160);
    expect(result.groups.flatMap(group => group.sessionIds).length + result.leaves.length).toBe(1000);
    expect(new Set([...result.groups.flatMap(group => group.sessionIds), ...result.leaves.map(leaf => leaf.sessionId)]).size).toBe(1000);
  });

  it('does not make other individual leaves jump when adding a session without changing levels', () => {
    const old = generateMonthlyTree(base);
    const changed = generateMonthlyTree({...base, sessions:[...base.sessions, {...base.sessions[0], sessionId:'new'}]});
    expect(changed.leaves.find(leaf => leaf.sessionId === 'a')).toEqual(old.leaves.find(leaf => leaf.sessionId === 'a'));
  });

  it('exposes branches omitted by the drawing limit and keeps every session accessible', () => {
    const sessions = Array.from({length: 180}, (_, i) => ({...base.sessions[0], sessionId: `s${i}`, workItemId: `w${i}`}));
    const result = generateMonthlyTree({...base, sessions});
    expect(result.branchesTruncated).toBe(true);
    expect(result.branches).toHaveLength(100);
    expect(result.omittedBranchWorkItemIds).toHaveLength(80);
    expect(new Set([...result.leaves.map(leaf => leaf.sessionId), ...result.groups.flatMap(group => group.sessionIds)]).size).toBe(180);
  });

  it('does not invent a placement for otherwise valid sessions and excludes invalid sessions', () => {
    const result = generateMonthlyTree({...base, sessions: [
      {...base.sessions[0], placement: 'unknown'},
      {...base.sessions[0], sessionId: 'invalid', status: 'invalid'},
    ]});
    expect(result.leaves).toHaveLength(0);
    expect(result.unknownSessionIds).toEqual(['a']);
    expect(result.invalidSessionIds).toEqual(['invalid']);
  });

  it('draws a closed work-item branch even when all its sessions are invalid or unknown, without inventing leaves', () => {
    const result = generateMonthlyTree({...base, sessions: [
      {...base.sessions[0], sessionId: 'invalid-only', workItemId: 'invalid-work', status: 'invalid', placement: 'branch'},
      {...base.sessions[0], sessionId: 'unknown-only', workItemId: 'unknown-work', status: 'unknown', placement: 'branch', qualityScore: null},
      {...base.sessions[0], sessionId: 'unknown-placement', workItemId: 'not-confirmed', status: 'unknown', placement: 'unknown', qualityScore: null},
    ]});
    expect(result.branches.map(branch => branch.workItemId)).toEqual(['invalid-work', 'unknown-work']);
    expect(result.leaves).toHaveLength(0);
    expect(result.groups).toHaveLength(0);
    expect(result.invalidSessionIds).toEqual(['invalid-only']);
    expect(result.unknownSessionIds).toEqual(['unknown-only', 'unknown-placement']);
  });

  it('freezes the withered leaf appearance at month end and retains a visible minimum', () => {
    const sample = {...base, sessions: [base.sessions[2]]};
    const november = generateMonthlyTree({...sample, asOfLocalDate: '2026-11-30'});
    const january = generateMonthlyTree({...sample, asOfLocalDate: '2027-01-31'});
    expect(january.leaves).toEqual(november.leaves);
    expect(january.leaves[0].opacity).toBeGreaterThanOrEqual(0.35);
  });

  it('rejects a session assigned to a different month instead of silently moving it', () => {
    expect(() => generateMonthlyTree({...base, sessions: [{...base.sessions[0], localDate:'2026-10-31'}]})).toThrow();
  });

  it('represents an uncertain streak independently from a confirmed zero', () => {
    expect(generateMonthlyTree({...base, streak: null}).streakIncomplete).toBe(true);
    expect(generateMonthlyTree({...base, streak: 0}).streakIncomplete).toBe(false);
    expect(generateMonthlyTree({...base, streak: 3, streakIncomplete: true}).streakIncomplete).toBe(true);
  });

  it('connects all work item branches to the L-system scaffold and anchors leaves across seeds and levels', () => {
    const onSegment = (point: {x: number; y: number}, segment: {x1: number; y1: number; x2: number; y2: number}) => {
      const dx = segment.x2 - segment.x1;
      const dy = segment.y2 - segment.y1;
      const cross = Math.abs((point.x - segment.x1) * dy - (point.y - segment.y1) * dx);
      const dot = (point.x - segment.x1) * dx + (point.y - segment.y1) * dy;
      return cross <= Math.max(1, Math.hypot(dx, dy) * 0.002) && dot >= -0.01 && dot <= dx * dx + dy * dy + 0.01;
    };
    const credits = [0, 7000, 24000, 72000, 200000];
    for (const seed of ['-9223372036854775808', '0', '9223372036854775807']) {
      for (const [index, totalCredit] of credits.entries()) {
        const sessions = Array.from({length: 30}, (_, i) => ({
          ...base.sessions[i % 3], sessionId: `s${i}`, workItemId: `w${i % 12}`,
          placement: i % 4 === 0 ? 'pending' as const : 'branch' as const,
        }));
        const tree = generateMonthlyTree({...base, seed, totalCredit, sessions});
        expect(tree.levels).toBe(index + 1);
        tree.scaffold.forEach((segment, segmentIndex) => {
          const atRoot = segment.x1 === 500 && segment.y1 === 900;
          const followsEarlier = tree.scaffold.slice(0, segmentIndex).some(previous => previous.x2 === segment.x1 && previous.y2 === segment.y1);
          expect(atRoot || followsEarlier).toBe(true);
        });
        expect(tree.pendingStem).not.toBeNull();
        expect(tree.scaffold.some(segment => segment.x2 === tree.pendingStem?.x1 && segment.y2 === tree.pendingStem?.y1)).toBe(true);
        for (const branch of tree.branches) {
          expect(tree.scaffold.some(segment => segment.x2 === branch.x1 && segment.y2 === branch.y1)).toBe(true);
        }
        for (const leaf of tree.leaves) {
          const segments = leaf.placement === 'branch'
            ? tree.branches.filter(branch => branch.workItemId === leaf.workItemId)
            : tree.pendingStem ? [tree.pendingStem] : [];
          expect(segments.some(segment => onSegment(leaf, segment))).toBe(true);
        }
      }
    }
  });

  it('rejects duplicated sessions, malformed seed, unsupported rules and invalid data', () => {
    expect(() => generateMonthlyTree({...base, sessions:[base.sessions[0], base.sessions[0]]})).toThrow();
    expect(() => generateMonthlyTree({...base, seed: '9223372036854775808'})).toThrow();
    expect(() => generateMonthlyTree({...base, rulesVersion: 2})).toThrow();
    expect(() => generateMonthlyTree({...base, totalCredit: -1})).toThrow();
  });
});
