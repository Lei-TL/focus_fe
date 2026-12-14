import { dominantTreeType, toTreeInput } from './monthly-tree-view';
import type { MonthlyTreeSnapshot, TreeSession } from './monthly-tree-service';

const session = (id: string, type: TreeSession['taskType'], seconds: number, placement: TreeSession['placement'] = 'branch'): TreeSession => ({
  serverStartTime: '2026-11-01T08:00:00Z', projectNameAtScoring: null, dailyCapApplied: null,
  id, localDate: '2026-11-01', workItemTitleAtScoring: 'Công việc', status: 'valid', placement, qualityScore: 0.8, grossSeconds: seconds,
  effectiveSeconds: seconds, creditedSeconds: seconds, growthDelta: seconds,
  taskType: type, flags: [],
});
const base: MonthlyTreeSnapshot = { month: '2026-11', asOfDate: '2026-11-26', seed: '-9223372036854775808', rulesVersion: 1, revision: '1', partial: false, unknownMonthCount: 0, totalCredit: 200, creditOverflow: false, streak: 3, streakIncomplete: false, nextCursor: null, totalSessions: 2, materialized: true, clusters: [], snapshotToken: 'token', creditedByType: [{ taskType: 'Coding', creditedSeconds: '100' }, { taskType: 'Design', creditedSeconds: '100' }], validCount: 2, cancelledCount: 0, pendingCount: 1, branchCount: 1, items: [{ id: 'work', title: 'Công việc', sessions: [session('a', 'Coding', 100), session('b', 'Design', 100, 'pending')] }] };

test('dominant type uses credited seconds and a fixed type order for ties', () => {
  expect(dominantTreeType(base)).toBe('Design');
  expect(dominantTreeType({ ...base, creditedByType: [{ taskType: 'Coding', creditedSeconds: '101' }, { taskType: 'Design', creditedSeconds: '100' }] })).toBe('Coding');
  expect(dominantTreeType({ ...base, creditedByType: [{ taskType: 'Coding', creditedSeconds: '9007199254740993' }, { taskType: 'Design', creditedSeconds: '9007199254740992' }] })).toBe('Coding');
  expect(dominantTreeType({ ...base, creditedByType: [{ taskType: 'Coding', creditedSeconds: '1000' }, { taskType: 'Design', creditedSeconds: '999' }] })).toBe('Coding');
});
test('does not claim a dominant type if known data is absent or partial', () => {
  expect(dominantTreeType({ ...base, partial: true })).toBeNull();
  expect(dominantTreeType({ ...base, creditedByType: [] })).toBeNull();
});
test('flattens sessions without losing branch/pending placement or precision of seed', () => {
  const input = toTreeInput(base);
  expect(input.seed).toBe('-9223372036854775808');
  expect(input.sessions.map((s) => s.placement)).toEqual(['branch', 'pending']);
  expect(input.sessions.map((s) => s.sessionId)).toEqual(['a', 'b']);
});
