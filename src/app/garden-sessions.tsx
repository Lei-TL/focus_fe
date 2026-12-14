import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/auth-context';
import {
  clearMonthlyTreeCache,
  getMonthlyTree,
  peekMonthlyTree,
  type MonthlyTreeSnapshot,
  type TreeLoad,
  type TreeSession,
} from '@/services/monthly-tree-service';
import { isWorkItemType, workItemTypeLabel } from '@/services/work-item-options';
import { colors, fonts } from '@/theme/tokens';

type Scope =
  | { kind: 'all' }
  | { kind: 'work'; id: string; placement?: 'branch' | 'pending' }
  | { kind: 'sessions'; ids: string[] }
  | { kind: 'cluster'; id: string };

type LookupParams = Record<string, string | string[] | undefined>;
type PageTarget = { cursor: string | null; history: (string | null)[] };
type PageLoad = { base: TreeLoad; target: PageTarget; scope: Scope; data: TreeLoad | null };
type Cluster = MonthlyTreeSnapshot['clusters'][number];

const FIRST_PAGE: PageTarget = { cursor: null, history: [] };
const ALL_SESSIONS: Scope = { kind: 'all' };
const UNKNOWN_TITLE = 'Chưa rõ tên việc lúc chấm';

function validMonth(value: LookupParams['month']): value is string {
  return typeof value === 'string' && /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 160;
}

function parseScope({ workItemId, placement, sessionIds, clusterId }: LookupParams): Scope | null {
  const scopes = [workItemId, sessionIds, clusterId].filter(value => value !== undefined);
  if (scopes.length > 1 || (placement !== undefined && workItemId === undefined)) return null;
  if (workItemId !== undefined) {
    if (!validId(workItemId) || (placement !== undefined && placement !== 'branch' && placement !== 'pending')) return null;
    return { kind: 'work', id: workItemId, placement };
  }
  if (clusterId !== undefined) {
    return validId(clusterId) ? { kind: 'cluster', id: clusterId } : null;
  }
  if (sessionIds !== undefined) {
    if (typeof sessionIds !== 'string' || sessionIds.length > 8192) return null;
    try {
      const ids: unknown = JSON.parse(sessionIds);
      if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100 || !ids.every(validId)) return null;
      return { kind: 'sessions', ids: [...new Set(ids)] };
    } catch {
      return null;
    }
  }
  return ALL_SESSIONS;
}

function groupSessions(snapshot: MonthlyTreeSnapshot | undefined, scope: Scope, month: string) {
  const groups = new Map<string, TreeSession[]>();
  for (const item of snapshot?.items ?? []) {
    if (scope.kind === 'work' && item.id !== scope.id) continue;
    for (const session of item.sessions) {
      if (scope.kind === 'work' && scope.placement && session.placement !== scope.placement) continue;
      if (scope.kind === 'sessions' && !scope.ids.includes(session.id)) continue;
      const date = typeof session.localDate === 'string' && session.localDate.startsWith(month + '-') &&
        /^\d{4}-\d{2}-(0[1-9]|[12]\d|3[01])$/.test(session.localDate) ? session.localDate : '';
      const group = groups.get(date);
      if (group) group.push(session);
      else groups.set(date, [session]);
    }
  }
  return [...groups.entries()].sort(([a], [b]) => a > b ? -1 : a < b ? 1 : 0);
}

function qualityText(session: TreeSession): string | null {
  const score = session.qualityScore;
  return session.status !== 'unknown' && typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 1
    ? Math.round(score * 100) + '%'
    : null;
}

const statuses = { valid: 'Hợp lệ', cancelled: 'Đã hủy', invalid: 'Không đủ điều kiện', unknown: 'Chưa rõ trạng thái' };
const placements = { branch: 'Đã gắn nhánh', pending: 'Chờ gắn nhánh', unknown: 'Chưa rõ vị trí' };

function sessionStatus(session: TreeSession): string {
  return session.status === 'valid' && session.placement !== 'branch' ? placements[session.placement] : statuses[session.status];
}

function clusterLabel(cluster: Cluster): string {
  return cluster.count + ' phiên · ' + statuses[cluster.status as keyof typeof statuses] + ' · ' + placements[cluster.placement as keyof typeof placements];
}

function duration(value: number | null): string {
  if (value === null || !Number.isFinite(value) || value < 0) return 'Chưa có dữ liệu';
  const seconds = Math.floor(value);
  return Math.floor(seconds / 60) + 'p ' + String(seconds % 60).padStart(2, '0') + 's';
}

function errorStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}

function matchesSnapshot(base: MonthlyTreeSnapshot, next: MonthlyTreeSnapshot): boolean {
  return base.month === next.month && base.revision === next.revision && base.asOfDate === next.asOfDate &&
    base.seed === next.seed && base.rulesVersion === next.rulesVersion && base.totalSessions === next.totalSessions &&
    base.snapshotToken === next.snapshotToken;
}

function Action({ label, onPress, disabled, expanded }: {
  label: string; onPress: () => void; disabled?: boolean; expanded?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, expanded }} disabled={disabled} onPress={onPress} style={styles.action}>
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

function SessionDetails({ session, close }: { session: TreeSession; close: () => void }) {
  const quality = qualityText(session);
  const unavailable = session.status === 'unknown' || (session.status === 'cancelled' && quality === null);
  const type = session.taskType;
  return (
    <View style={styles.detail} testID="garden-lookup-detail">
      <Text style={styles.body}>Loại lúc chấm: {type ? isWorkItemType(type) ? workItemTypeLabel(type) : 'Chưa hỗ trợ (' + type + ')' : 'Chưa có dữ liệu'}</Text>
      <Text style={styles.body}>Thời lượng: {duration(session.grossSeconds)}</Text>
      <Text style={styles.body}>Hiệu dụng: {duration(unavailable ? null : session.effectiveSeconds)}</Text>
      <Text style={styles.body}>Chất lượng: {quality ?? 'Chưa có dữ liệu'}</Text>
      <Text style={styles.body}>Thời gian được cộng: {duration(unavailable ? null : session.creditedSeconds)}</Text>
      {!unavailable && session.creditedSeconds === 0 ? <Text style={styles.note}>Chưa có thời gian được cộng.</Text> : null}
      {session.flags.length ? <Text style={styles.note}>Dữ liệu phiên có thể chưa đầy đủ hoặc chưa chính xác.</Text> : null}
      <Action label="Đóng chi tiết" onPress={close} />
    </View>
  );
}

function MonthSessions({ month, userId, initialScope, fromGarden }: {
  month: string; userId: string; initialScope: Scope; fromGarden: boolean;
}) {
  const [base, setBase] = useState<TreeLoad | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [baseError, setBaseError] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>(initialScope);
  const [target, setTarget] = useState<PageTarget>(FIRST_PAGE);
  const [page, setPage] = useState<PageLoad | null>(null);
  const [changed, setChanged] = useState(false);
  const [showClusters, setShowClusters] = useState(false);
  const [clusterStart, setClusterStart] = useState(0);
  const [selected, setSelected] = useState<string | null>(() => initialScope.kind === 'sessions' && initialScope.ids.length === 1 ? initialScope.ids[0] : null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const previousPage = useRef<PageLoad | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const cached = fromGarden && attempt === 0 ? peekMonthlyTree(userId, month) : undefined;
    const request = cached ? Promise.resolve(cached) : getMonthlyTree(userId, month, controller.signal);
    request.then(data => {
      if (!controller.signal.aborted) setBase(data);
    }).catch(error => {
      if (!controller.signal.aborted) {
        const status = errorStatus(error);
        setBaseError(status === 401 || status === 403 ? 'Không thể truy cập các phiên của tháng này.' : 'Không tải được các phiên của tháng này.');
      }
    });
    return () => controller.abort();
  }, [attempt, fromGarden, month, userId]);

  const cluster = scope.kind === 'cluster' ? base?.snapshot.clusters.find(item => item.id === scope.id) : undefined;
  const missingCluster = !!base && scope.kind === 'cluster' && !cluster;
  const activePage = page?.base === base && page.scope === scope && page.target === target ? page : null;
  useEffect(() => {
    if (!base || activePage || missingCluster || (!cluster && !target.cursor)) return;
    const controller = new AbortController();
    const selection = cluster ? { id: cluster.id, token: base.snapshot.snapshotToken } : undefined;
    getMonthlyTree(userId, month, controller.signal, target.cursor, selection).then(data => {
      if (controller.signal.aborted) return;
      if (!matchesSnapshot(base.snapshot, data.snapshot)) throw { response: { status: 409 } };
      setPage({ base, scope, target, data });
    }).catch(error => {
      if (controller.signal.aborted) return;
      const status = errorStatus(error);
      if (status === 401 || status === 403) {
        previousPage.current = null;
        clearMonthlyTreeCache();
        setBase(null);
        setPage(null);
        setSelected(null);
        setBaseError('Không thể truy cập các phiên của tháng này.');
      } else if (status === 409) {
        previousPage.current = null;
        clearMonthlyTreeCache();
        setPage(null);
        setBase(null);
        setSelected(null);
        setScope(ALL_SESSIONS);
        setTarget(FIRST_PAGE);
        setShowClusters(false);
        setClusterStart(0);
        setChanged(true);
        setAttempt(value => value + 1);
      } else {
        setPage({ base, scope, target, data: null });
      }
    });
    return () => controller.abort();
  }, [activePage, base, cluster, missingCluster, month, scope, target, userId]);

  const requiresPage = scope.kind === 'cluster' || target.cursor !== null;
  const data = requiresPage ? activePage?.data?.snapshot : base?.snapshot;
  const groups = groupSessions(data, scope, month);
  const monthLabel = 'Tháng ' + month.slice(5) + ' · ' + month.slice(0, 4);
  const busy = !baseError && (!base || (requiresPage && !activePage && !missingCluster));
  const pageError = activePage !== null && activePage.data === null;
  const clusterOptions = base?.snapshot.clusters ?? [];

  const setLookupScope = (value: Scope) => {
    previousPage.current = null;
    setScope(value);
    setTarget(FIRST_PAGE);
    setPage(null);
    setSelected(null);
    setShowClusters(false);
    setClusterStart(0);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const goToPage = (cursor: string | null, history: (string | null)[]) => {
    const previous = previousPage.current;
    if (activePage?.data) previousPage.current = activePage;
    // Recover the page the user just left if the new request failed or is still pending.
    const restore = !activePage?.data && previous && previous.base === base && previous.scope === scope && previous.target.cursor === cursor
      ? previous
      : null;
    if (restore) setPage(restore);
    setTarget(restore?.target ?? { cursor, history });
    setSelected(null);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const work = scope.kind === 'work' ? base?.snapshot.items.find(item => item.id === scope.id) : undefined;
  const scopeLabel = scope.kind === 'work'
    ? [scope.placement === 'branch' ? 'Nhánh' : scope.placement === 'pending' ? 'Vùng chờ' : '', work?.title ?? 'Công việc đã chọn'].filter(Boolean).join(' · ')
    : scope.kind === 'sessions' ? 'Phiên từ lá đã chọn' : cluster ? clusterLabel(cluster) : '';

  return (
    <ScrollView ref={scroll} testID="garden-lookup-scroll" contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>Phiên tập trung</Text>
      <Text style={styles.note}>{monthLabel}{base ? ' · ' + base.snapshot.totalSessions + ' phiên' : ''}</Text>
      {baseError ? (
        <View style={styles.status}>
          <Text accessibilityRole="alert" style={styles.body}>{baseError}</Text>
          <Action label="Thử lại" onPress={() => { setBaseError(null); setTarget(FIRST_PAGE); setAttempt(value => value + 1); }} />
        </View>
      ) : null}
      {base?.cached ? <Text style={styles.note} accessibilityRole="alert">Dữ liệu lần cuối đã tải · {new Date(base.loadedAt).toLocaleString('vi-VN')}</Text> : null}
      {base?.snapshot.partial ? <Text style={styles.note}>Thông tin một số phiên có thể chưa đầy đủ.</Text> : null}
      {base && base.snapshot.unknownMonthCount > 0 ? <Text style={styles.note}>{base.snapshot.unknownMonthCount} phiên chưa xác định được tháng.</Text> : null}
      {changed && base ? <Text style={styles.note} accessibilityRole="alert">Dữ liệu tháng đã thay đổi. Đã tải lại từ đầu.</Text> : null}
      {scopeLabel ? <Text style={styles.scope}>{scopeLabel}</Text> : null}
      {scope.kind !== 'all' && base ? <Action label="Xem toàn bộ phiên" onPress={() => setLookupScope(ALL_SESSIONS)} /> : null}
      {scope.kind === 'all' && base && base.snapshot.totalSessions > 100 && clusterOptions.length > 0
        ? <Action label={showClusters ? 'Ẩn cụm phiên' : 'Xem cụm phiên'} expanded={showClusters} onPress={() => setShowClusters(value => !value)} /> : null}
      {showClusters ? (
        <View style={styles.status}>
          {clusterOptions.slice(clusterStart, clusterStart + 8).map(option => <Action key={option.id} label={clusterLabel(option)} onPress={() => setLookupScope({ kind: 'cluster', id: option.id })} />)}
          <View style={styles.actions}>
            {clusterStart > 0 ? <Action label="Nhóm cụm trước" onPress={() => setClusterStart(value => value - 8)} /> : null}
            {clusterStart + 8 < clusterOptions.length ? <Action label="Nhóm cụm tiếp theo" onPress={() => setClusterStart(value => value + 8)} /> : null}
          </View>
        </View>
      ) : null}
      {data && (target.history.length > 0 || data.nextCursor) ? (
        <Text style={styles.note}>{groups.reduce((count, [, sessions]) => count + sessions.length, 0)} phiên trên trang này</Text>
      ) : null}
      {busy ? <View style={styles.status} accessibilityLiveRegion="polite"><ActivityIndicator color={colors.primary} /><Text style={styles.note}>Đang tải phiên…</Text></View> : null}
      {missingCluster ? <Text style={styles.body}>Cụm này không còn trong dữ liệu tháng.</Text> : null}
      {pageError ? <View style={styles.status}><Text accessibilityRole="alert" style={styles.body}>Không tải được trang phiên.</Text><Action label="Thử lại" onPress={() => setPage(null)} /></View> : null}
      {data && !busy && groups.length === 0 ? <Text style={styles.body}>{scope.kind === 'all' && data.totalSessions === 0 ? 'Tháng này chưa có phiên tập trung' : 'Trang này chưa có phiên phù hợp.'}</Text> : null}
      {groups.map(([date, sessions]) => {
        const dayLabel = date ? date.slice(8) + ' tháng ' + month.slice(5) : 'Chưa rõ ngày';
        return (
          <View key={date} style={styles.day}>
            <Text accessibilityRole="header" style={styles.dayTitle}>{dayLabel}</Text>
            {sessions.map(session => {
              const title = session.workItemTitleAtScoring ?? UNKNOWN_TITLE;
              const quality = qualityText(session);
              const info = sessionStatus(session) + (quality === null ? '' : ' · Chất lượng ' + quality);
              const expanded = selected === session.id;
              return (
                <View key={session.id} style={styles.rowGroup}>
                  <Pressable
                    testID={'garden-lookup-session-' + session.id}
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    accessibilityLabel={[title, dayLabel, info].join(', ')}
                    onPress={() => setSelected(expanded ? null : session.id)}
                    style={styles.row}
                  >
                    <View style={styles.rowCopy}>
                      <Text style={styles.rowTitle}>{title}</Text>
                      <Text style={styles.note}>{info}</Text>
                    </View>
                    <Ionicons name={expanded ? 'chevron-down' : 'chevron-forward'} size={17} color={colors.primary} accessible={false} />
                  </Pressable>
                  {expanded ? <SessionDetails session={session} close={() => setSelected(null)} /> : null}
                </View>
              );
            })}
          </View>
        );
      })}
      {base && (target.history.length > 0 || data?.nextCursor) ? (
        <View style={styles.actions}>
          {target.history.length > 0 ? (
            <Action label="Trang phiên trước" onPress={() => {
              const history = target.history.slice(0, -1);
              goToPage(target.history[target.history.length - 1] ?? null, history);
            }} />
          ) : null}
          {target.cursor ? <Action label="Về đầu" onPress={() => goToPage(null, [])} /> : null}
          {data?.nextCursor ? <Action label="Trang phiên tiếp theo" onPress={() => goToPage(data.nextCursor, [...target.history, target.cursor].slice(-50))} /> : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

export default function GardenSessions() {
  const params = useLocalSearchParams<LookupParams>();
  const router = useRouter();
  const { profile, status } = useAuth();
  const month = validMonth(params.month) ? params.month : null;
  const scope = parseScope(params);
  const userId = status === 'signedIn' ? profile?.id : undefined;
  const fromGarden = router.canGoBack();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (month) router.replace({ pathname: '/(tabs)/garden', params: { month } });
    else router.replace('/(tabs)/garden');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.navigation}>
        <Pressable accessibilityRole="button" accessibilityLabel="Về Vườn" onPress={goBack} style={styles.back}>
          <Ionicons name="arrow-back" size={20} color={colors.primaryDeep} accessible={false} />
          <Text style={styles.actionText}>Về Vườn</Text>
        </Pressable>
      </View>
      {!month || !scope ? <Text style={styles.routeError} accessibilityRole="alert">Đường dẫn phiên không hợp lệ.</Text>
        : userId ? <MonthSessions key={JSON.stringify([userId, month, scope])} month={month} userId={userId} initialScope={scope} fromGarden={fromGarden} />
          : <Text style={styles.routeError} accessibilityRole="alert">Không thể truy cập các phiên của tháng này.</Text>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  navigation: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16 },
  back: { alignSelf: 'flex-start', minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  content: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 28, gap: 10 },
  title: { fontFamily: fonts.bold, color: colors.text, fontSize: 25, lineHeight: 32 },
  scope: { fontFamily: fonts.semibold, color: colors.text, fontSize: 15, lineHeight: 21 },
  body: { fontFamily: fonts.regular, color: colors.text, fontSize: 14, lineHeight: 21 },
  note: { fontFamily: fonts.regular, color: colors.muted, fontSize: 13, lineHeight: 19 },
  routeError: { alignSelf: 'center', width: '100%', maxWidth: 620, padding: 16, color: colors.text, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  status: { gap: 6, alignItems: 'flex-start', paddingVertical: 8 },
  day: { paddingTop: 6 },
  dayTitle: { fontFamily: fonts.semibold, color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 2 },
  rowGroup: { borderBottomWidth: 1, borderBottomColor: colors.border },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontFamily: fonts.semibold, color: colors.text, fontSize: 14, lineHeight: 20 },
  detail: { backgroundColor: colors.background, borderRadius: 12, gap: 5, padding: 12, marginBottom: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  action: { alignSelf: 'flex-start', minHeight: 48, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.primarySoft },
  actionText: { fontFamily: fonts.semibold, color: colors.primaryDeep, fontSize: 14, lineHeight: 20 },
});
