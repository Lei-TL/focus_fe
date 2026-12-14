import type { MonthlyTreeInput } from '@/domain/monthly-tree-engine';
import type { MonthlyTreeSnapshot } from './monthly-tree-service';

// Stable tie order matches the backend's explicit TaskType enum values.
export const TREE_TYPE_ORDER = ['Analysis', 'Design', 'Coding', 'Testing', 'Debugging', 'CodeReview', 'Refactor', 'Documentation', 'Learning'] as const;
export function dominantTreeType(snapshot: MonthlyTreeSnapshot): string | null {
  if (snapshot.partial || snapshot.unknownMonthCount > 0) return null;
  const totals = new Map<string, bigint>();
  for (const entry of snapshot.creditedByType) {
    if (typeof entry.creditedSeconds !== 'string' || !/^\d+$/.test(entry.creditedSeconds)) return null;
    const seconds = BigInt(entry.creditedSeconds);
    if (seconds > BigInt(0)) {
      if (!entry.taskType || !TREE_TYPE_ORDER.includes(entry.taskType as typeof TREE_TYPE_ORDER[number])) return null;
      totals.set(entry.taskType, (totals.get(entry.taskType) ?? BigInt(0)) + seconds);
    }
  }
  let best: string | null = null;
  let bestValue = BigInt(0);
  for (const type of TREE_TYPE_ORDER) {
    const value = totals.get(type) ?? BigInt(0);
    if (value > bestValue) { best = type; bestValue = value; }
  }
  return best;
}

export function toTreeInput(snapshot: MonthlyTreeSnapshot): MonthlyTreeInput {
  if (typeof snapshot.totalCredit !== 'number' || !Number.isFinite(snapshot.totalCredit)) {
    throw new Error('Credit unavailable');
  }
  return {
    seed: snapshot.seed, rulesVersion: snapshot.rulesVersion, month: snapshot.month,
    asOfLocalDate: snapshot.asOfDate, totalCredit: snapshot.totalCredit,
    streak: snapshot.streak, streakIncomplete: snapshot.streakIncomplete,
    sessions: snapshot.items.flatMap((item) => item.sessions.map((session) => ({
      sessionId: session.id, workItemId: item.id, workItemTitle: session.workItemTitleAtScoring ?? 'Tên tại thời điểm phiên chưa có dữ liệu',
      localDate: session.localDate, status: session.status, qualityScore: session.qualityScore,
      placement: session.placement, flags: session.flags,
    }))),
  };
}
