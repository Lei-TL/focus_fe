/** Pure version-1 L-system layout. All coordinates are in a 1000×1000 view box. */
export interface MonthlyTreeSession {
  sessionId: string;
  workItemId: string;
  workItemTitle: string;
  localDate: string | null;
  status: 'valid' | 'invalid' | 'cancelled' | 'unknown';
  qualityScore: number | null;
  placement: 'branch' | 'pending' | 'unknown';
  flags: string[];
}

export interface MonthlyTreeInput {
  /** A signed Int64 decimal string; never convert this value through JS number. */
  seed: string;
  rulesVersion: number;
  month: string;
  asOfLocalDate: string;
  totalCredit: number;
  streak: number | null;
  /** A numeric streak may be only a lower bound when historical evidence is incomplete. */
  streakIncomplete?: boolean;
  sessions: MonthlyTreeSession[];
}

export interface TreeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

export interface TreeBranch extends TreeSegment {
  workItemId: string;
}

export interface TreeLeaf {
  sessionId: string;
  workItemId: string;
  x: number;
  y: number;
  size: number;
  opacity: number;
  kind: 'valid' | 'withered';
  placement: 'branch' | 'pending';
}

export interface TreeGroup {
  id: string;
  workItemId: string | null;
  kind: 'valid' | 'withered' | 'mixed';
  placement: 'branch' | 'pending' | 'mixed';
  count: number;
  sessionIds: string[];
  x: number;
  y: number;
}

export interface MonthlyTreeGeometry {
  levels: number;
  trunkWidth: number;
  streakIncomplete: boolean;
  scaffold: TreeSegment[];
  /** A visually distinct, connected holding area; not a completed work-item branch. */
  pendingStem: TreeSegment | null;
  branches: TreeBranch[];
  leaves: TreeLeaf[];
  groups: TreeGroup[];
  unknownSessionIds: string[];
  invalidSessionIds: string[];
  /** More work items exist than can be drawn individually; IDs remain in leaves/groups. */
  branchesTruncated: boolean;
  /** Callers must expose these in the source snapshot's accessible list. */
  omittedBranchWorkItemIds: string[];
}

// Versioned, deliberately bounded defaults; these are not historical business decisions.
const MAX_LEVELS = 5;
const MAX_BRANCHES = 100;
const MAX_INDIVIDUAL_LEAVES = 120;
const MAX_GROUPS = 40;

function hash(text: string): number {
  let result = 2166136261;
  for (let i = 0; i < text.length; i++) result = Math.imul(result ^ text.charCodeAt(i), 16777619);
  return result >>> 0;
}

function unit(key: string): number { return hash(key) / 4294967295; }
function round(value: number): number { return Math.round(value * 1000) / 1000; }
function clamp(value: number, min: number, max: number): number { return Math.max(min, Math.min(max, value)); }

function validSeed(seed: string): boolean {
  if (!/^(0|-[1-9]\d*|[1-9]\d*)$/.test(seed)) return false;
  const negative = seed.startsWith('-');
  const digits = negative ? seed.slice(1) : seed;
  const limit = negative ? '9223372036854775808' : '9223372036854775807';
  return digits.length < limit.length || (digits.length === limit.length && digits <= limit);
}

function dateDay(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Invalid local date');
  const time = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) throw new Error('Invalid local date');
  return time / 86400000;
}

function monthEnd(month: string): number {
  const year = Number(month.slice(0, 4));
  const value = Number(month.slice(5));
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || year < 1) throw new Error('Invalid month');
  return Date.UTC(year, value, 0) / 86400000;
}

function compare(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }

/** Grammar v1: axiom F, production F→F[+F]. Square brackets restore turtle state. */
function makeScaffold(levels: number, key: string): TreeSegment[] {
  let grammar = 'F';
  for (let i = 1; i < levels; i++) grammar = grammar.replace(/F/g, 'F[+F]');
  let x = 500; let y = 900; let angle = -Math.PI / 2; let length = 200;
  const stack: {x: number; y: number; angle: number; length: number}[] = [];
  const result: TreeSegment[] = [];
  for (let i = 0; i < grammar.length; i++) {
    const char = grammar[i];
    if (char === '[') stack.push({x, y, angle, length});
    else if (char === ']') {
      const last = stack.pop();
      if (!last) throw new Error('Invalid grammar');
      ({x, y, angle, length} = last);
    } else if (char === '+') {
      angle += (unit(`${key}:angle:${i}`) < 0.5 ? -1 : 1) * (0.45 + unit(`${key}:bend:${i}`) * 0.3);
      length *= 0.72;
    } else if (char === 'F') {
      const x2 = clamp(x + Math.cos(angle) * length, 25, 975);
      const y2 = clamp(y + Math.sin(angle) * length, 35, 900);
      result.push({x1: round(x), y1: round(y), x2: round(x2), y2: round(y2), width: 5});
      x = x2; y = y2;
    }
  }
  return result;
}

function selectScaffold(scaffold: TreeSegment[], key: string): TreeSegment {
  return scaffold[hash(key) % scaffold.length];
}

function pointOn(segment: TreeSegment, key: string): {x: number; y: number} {
  const fraction = 0.2 + unit(key) * 0.75;
  return {
    x: round(segment.x1 + (segment.x2 - segment.x1) * fraction),
    y: round(segment.y1 + (segment.y2 - segment.y1) * fraction),
  };
}

export function generateMonthlyTree(input: MonthlyTreeInput): MonthlyTreeGeometry {
  if (!validSeed(input.seed)) throw new Error('Invalid Int64 seed');
  if (input.rulesVersion !== 1) throw new Error('Unsupported rules version');
  const end = monthEnd(input.month);
  const asOf = Math.min(dateDay(input.asOfLocalDate), end);
  if (!Number.isFinite(input.totalCredit) || input.totalCredit < 0) throw new Error('Invalid total credit');
  if (input.streak !== null && (!Number.isSafeInteger(input.streak) || input.streak < 0)) throw new Error('Invalid streak');
  const levels = clamp(1 + Math.floor(Math.log1p(input.totalCredit / 3600)), 1, MAX_LEVELS);
  const key = `${input.seed}:${input.month}:${input.rulesVersion}`;
  const seen = new Set<string>();
  const unknownSessionIds: string[] = [];
  const invalidSessionIds: string[] = [];
  const drawable: TreeLeaf[] = [];
  const sessions = [...input.sessions].sort((a, b) => compare(a.sessionId, b.sessionId));
  const scaffold = makeScaffold(levels, key);
  const hasPending = sessions.some(session =>
    (session.status === 'valid' || session.status === 'cancelled') &&
    session.placement === 'pending' && session.localDate !== null,
  );
  const pendingStem: TreeSegment | null = hasPending ? {
    x1: scaffold[0].x2, y1: scaffold[0].y2,
    x2: round(clamp(scaffold[0].x2 + 180, 25, 975)),
    y2: round(clamp(scaffold[0].y2 + 70, 35, 900)), width: 3,
  } : null;
  const allBranches = [...new Set(sessions.filter(session =>
    session.placement === 'branch' && session.localDate !== null,
  ).map(session => session.workItemId))].sort(compare);
  const branches = allBranches.slice(0, MAX_BRANCHES).map(workItemId => {
    const anchor = selectScaffold(scaffold, `${key}:branch:${workItemId}:anchor`);
    const x1 = anchor.x2;
    const y1 = anchor.y2;
    const dx = (unit(`${key}:branch:${workItemId}:dx`) - 0.5) * 260;
    const dy = -70 - unit(`${key}:branch:${workItemId}:dy`) * 120;
    return {workItemId, x1, y1, x2: round(clamp(x1 + dx, 25, 975)), y2: round(clamp(y1 + dy, 35, 900)), width: 7};
  });
  const branchMap = new Map(branches.map(branch => [branch.workItemId, branch]));
  const forcedGroups: TreeLeaf[] = [];
  for (const session of sessions) {
    if (!session.sessionId || !session.workItemId || seen.has(session.sessionId)) throw new Error('Invalid or duplicate session');
    seen.add(session.sessionId);
    if (session.status === 'invalid') { invalidSessionIds.push(session.sessionId); continue; }
    if (session.status === 'unknown' || session.placement === 'unknown' || session.localDate === null) {
      unknownSessionIds.push(session.sessionId); continue;
    }
    if (!session.localDate.startsWith(`${input.month}-`)) throw new Error('Session belongs to another month');
    const localDay = dateDay(session.localDate);
    if (session.status === 'valid' && (session.qualityScore === null || !Number.isFinite(session.qualityScore) || session.qualityScore < 0 || session.qualityScore > 1)) {
      throw new Error('Invalid quality score');
    }
    const branch = session.placement === 'branch' ? branchMap.get(session.workItemId) : undefined;
    const anchor = branch ?? (session.placement === 'pending' ? pendingStem : null)
      ?? selectScaffold(scaffold, `${key}:leaf:${session.sessionId}:anchor`);
    const location = pointOn(anchor, `${key}:leaf:${session.sessionId}:position`);
    const days = Math.max(0, asOf - localDay);
    const leaf: TreeLeaf = {
      sessionId: session.sessionId,
      workItemId: session.workItemId,
      ...location,
      size: round(session.status === 'valid' ? 8 + 10 * (session.qualityScore ?? 0) : 10),
      opacity: round(session.status === 'cancelled' ? Math.max(0.35, Math.exp(-0.035 * days)) : 1),
      kind: session.status === 'cancelled' ? 'withered' : 'valid',
      placement: session.placement,
    };
    if (session.placement === 'branch' && !branch) forcedGroups.push(leaf);
    else drawable.push(leaf);
  }
  const leaves = drawable.slice(0, MAX_INDIVIDUAL_LEAVES);
  const bucket = new Map<string, TreeLeaf[]>();
  for (const leaf of [...drawable.slice(MAX_INDIVIDUAL_LEAVES), ...forcedGroups]) {
    const bucketKey = `${leaf.workItemId}\u0000${leaf.placement}\u0000${leaf.kind}`;
    const entries = bucket.get(bucketKey) ?? [];
    entries.push(leaf);
    bucket.set(bucketKey, entries);
  }
  const entries = [...bucket.entries()].sort((a, b) => compare(a[0], b[0]));
  const groups: TreeGroup[] = entries.slice(0, MAX_GROUPS - 1).map(([id, members]) => ({
    id, workItemId: members[0].workItemId, kind: members[0].kind, placement: members[0].placement,
    count: members.length, sessionIds: members.map(member => member.sessionId), x: members[0].x, y: members[0].y,
  }));
  const remaining = entries.slice(MAX_GROUPS - 1).flatMap(([, members]) => members);
  if (remaining.length) groups.push({
    id: 'overflow', workItemId: null, kind: 'mixed', placement: 'mixed', count: remaining.length,
    sessionIds: remaining.map(member => member.sessionId), x: scaffold[0].x2, y: scaffold[0].y2,
  });

  return {
    levels, trunkWidth: round(14 + Math.min(input.streak ?? 0, 30) * 0.35),
    streakIncomplete: input.streak === null || input.streakIncomplete === true,
    scaffold, pendingStem, branches, leaves, groups, unknownSessionIds, invalidSessionIds,
    branchesTruncated: allBranches.length > MAX_BRANCHES,
    omittedBranchWorkItemIds: allBranches.slice(MAX_BRANCHES),
  };
}
