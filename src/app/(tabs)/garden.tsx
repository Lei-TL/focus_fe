import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/auth-context';
import { useSession } from '@/context/session-context';
import { useDisplayPreferences } from '@/context/display-preferences';
import { WelcomeScene } from '@/components/auth/WelcomeScene';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import GardenTreeScene from '@/components/garden/GardenTreeScene';
import { gardenDensity, layoutFallbackGroups } from '@/components/garden/garden-density';
import SkiaTreePreview from '@/components/garden/SkiaTreePreview';
import { makeSkiaScene } from '@/components/garden/skia-tree-scene';
import { getScoredSessionQualities, getScoredSessionTypes } from '@/components/garden/skia-leaf-styles';
import { TreeButton, nativeSvgContainerAccessibility } from '@/components/garden/tree-button';
import { generateMonthlyTree, type MonthlyTreeGeometry } from '@/domain/monthly-tree-engine';
import { clearMonthlyTreeCache, getMonthlyTree, peekMonthlyTree, type MonthlyTreeSnapshot, type TreeLoad, type TreeSession } from '@/services/monthly-tree-service';
import { dominantTreeType, toTreeInput } from '@/services/monthly-tree-view';
import { colors, fonts, radius, spacing } from '@/theme/tokens';
import { useAppTheme } from '@/theme/theme-context';
import { NightSceneContext } from '@/components/garden/NightSceneContext';

const palette: Record<string, string> = { Analysis: '#287e9e', Design: '#6682bd', Coding: '#2d83a2', Testing: '#416f9f', Debugging: '#54799a', CodeReview: '#427c98', Refactor: '#4b8a9f', Documentation: '#6085a9', Learning: '#517ab0' };

type ViewState = { userId: string; month: string; attempt: number; data: TreeLoad | null; loading: boolean; error: boolean; quota?: boolean; restoreOffset?: number };
type LookupReturn = { userId: string; month: string; attempt: number; snapshot: MonthlyTreeSnapshot; offset: number };
type LookupScope = { workItemId: string; placement: 'branch' | 'pending' } | { sessionIds: string } | { clusterId: string };

function currentMonth(timeZone?: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit' }).formatToParts(new Date());
    return `${parts.find((part) => part.type === 'year')?.value}-${parts.find((part) => part.type === 'month')?.value}`;
  } catch {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}
function shiftMonth(value: string, direction: number): string {
  const [year, month] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + direction, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
const UNKNOWN_TITLE = 'Tên tại thời điểm phiên chưa có dữ liệu';
function formatCredit(value: number): string {
  const seconds = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  return `${Math.floor(seconds / 3600)}g ${Math.floor((seconds % 3600) / 60)}p`;
}
function describe(session: TreeSession): string {
  if (session.status === 'cancelled') return 'Đã hủy';
  if (session.status === 'invalid') return 'Không đủ điều kiện';
  if (session.status === 'unknown') return 'Chưa đủ dữ liệu';
  return session.placement === 'branch' ? 'Đã gắn vào nhánh' : session.placement === 'pending' ? 'Đang chờ việc hoàn thành' : 'Chưa rõ vị trí';
}
function sessionLabel(session: TreeSession): string {
  const quality = session.status === 'unknown' || session.qualityScore == null ? 'Chất lượng chưa có dữ liệu' : `Chất lượng ${Math.round(session.qualityScore * 100)}%`;
  return `${session.workItemTitleAtScoring ?? UNKNOWN_TITLE}, ${session.localDate ?? 'Chưa rõ ngày'}, ${describe(session)}, ${quality}`;
}
function clusterLabel(group: { count: number; status: string; placement: string }): string {
  const status = ({ valid: 'hợp lệ', invalid: 'không đủ điều kiện', cancelled: 'đã hủy', unknown: 'chưa rõ trạng thái' } as Record<string, string>)[group.status] ?? 'chưa rõ trạng thái';
  const placement = ({ branch: 'trên nhánh', pending: 'vùng chờ', unknown: 'chưa rõ vị trí' } as Record<string, string>)[group.placement] ?? 'chưa rõ vị trí';
  return `Cụm ${group.count} phiên ${status}, ${placement}, có thể gồm nhiều công việc`;
}

// Presentation only: leave the versioned L-system anchors unchanged. A stable
// fan separates leaves on the same segment and a fine twig keeps each one tied
// to its actual session anchor.
function leafPresentation(id: string, x: number, y: number, size: number) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  const angle = ((hash >>> 0) / 4294967295) * Math.PI * 2;
  const reach = 55 + ((hash >>> 8) & 31);
  const cx = Math.max(65, Math.min(935, x + Math.cos(angle) * reach));
  const cy = Math.max(65, Math.min(935, y + Math.sin(angle) * reach));
  const radius = 24 + size * 1.5;
  const d = `M ${cx} ${cy + radius} C ${cx - radius * 0.85} ${cy + radius * 0.2}, ${cx - radius * 0.8} ${cy - radius * 0.55}, ${cx} ${cy - radius} C ${cx + radius * 0.8} ${cy - radius * 0.55}, ${cx + radius * 0.85} ${cy + radius * 0.2}, ${cx} ${cy + radius} Z`;
  return { cx, cy, d, angle: angle * 180 / Math.PI + 90 };
}
function curvedSegment(s: { x1: number; y1: number; x2: number; y2: number }) {
  const dx = s.x2 - s.x1; const dy = s.y2 - s.y1;
  return `M ${s.x1} ${s.y1} Q ${s.x1 + dx * 0.18} ${s.y1 + dy * 0.7} ${s.x2} ${s.y2}`;
}

// The engine places each leaf on the straight segment. Recover its segment
// fraction and evaluate the same quadratic used to paint the branch.
function leafAnchor(geometry: MonthlyTreeGeometry, leaf: MonthlyTreeGeometry['leaves'][number]) {
  const branch = leaf.placement === 'branch' ? geometry.branches.find((item) => item.workItemId === leaf.workItemId) : null;
  if (!branch) return { x: leaf.x, y: leaf.y };
  const dx = branch.x2 - branch.x1; const dy = branch.y2 - branch.y1;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return { x: branch.x1, y: branch.y1 };
  const t = Math.max(0, Math.min(1, ((leaf.x - branch.x1) * dx + (leaf.y - branch.y1) * dy) / lengthSquared));
  const u = 1 - t;
  return {
    x: u * u * branch.x1 + 2 * u * t * (branch.x1 + dx * 0.18) + t * t * branch.x2,
    y: u * u * branch.y1 + 2 * u * t * (branch.y1 + dy * 0.7) + t * t * branch.y2,
  };
}

function treeViewBox(geometry: MonthlyTreeGeometry, hasClusters: boolean, layoutWidth: number): string {
  // Aggregate glyphs are laid out separately; their full view remains bounded.
  if (hasClusters) return '0 0 1000 1000';
  const segments = [...geometry.scaffold, ...geometry.branches, ...(geometry.pendingStem ? [geometry.pendingStem] : [])];
  const xs = segments.flatMap((s) => [s.x1, s.x2]);
  const ys = segments.flatMap((s) => [s.y1, s.y2]);
  const leafCenters: { x: number; y: number }[] = [];
  for (const leaf of geometry.leaves) {
    const anchor = leafAnchor(geometry, leaf);
    const point = leafPresentation(leaf.sessionId, anchor.x, anchor.y, leaf.size);
    leafCenters.push({ x: point.cx, y: point.cy });
    xs.push(point.cx - 85, point.cx + 85); ys.push(point.cy - 85, point.cy + 85);
  }
  for (const group of geometry.groups) { xs.push(group.x - 85, group.x + 85); ys.push(group.y - 85, group.y + 85); }
  const minX = Math.min(...xs) - 45; const maxX = Math.max(...xs) + 45;
  const minY = Math.min(...ys) - 45; const maxY = Math.max(...ys) + 45;
  const centerX = (minX + maxX) / 2; const centerY = (minY + maxY) / 2;
  let side = Math.max(350, maxX - minX, maxY - minY);
  // A 48.2dp target cannot fit inside a physically narrower surface. The list
  // remains the alternative there; otherwise include full circular hit areas.
  const width = Math.min(layoutWidth, 300);
  const ratio = 24.1 / width;
  if (ratio < 0.5) for (const point of leafCenters) {
    const extent = Math.max(Math.abs(point.x - centerX), Math.abs(point.y - centerY));
    side = Math.max(side, 2 * (extent + 52), 2 * extent / (1 - 2 * ratio) + 0.01);
  }
  return `${centerX - side / 2} ${centerY - side / 2} ${side} ${side}`;
}

function TreeArt({ geometry, color, titles, details, onLeaf, onGroup, onBranch, clusters = [], onCluster }: { geometry: MonthlyTreeGeometry; color: string; titles: Map<string, string>; details: Map<string, TreeSession>; onLeaf: (id: string) => void; onGroup: (ids: string[]) => void; onBranch: (id: string) => void; clusters?: MonthlyTreeSnapshot['clusters']; onCluster?: (id: string) => void }) {
  const drawable = clusters.filter((group) => (group.status === 'valid' || group.status === 'cancelled') && (group.placement === 'branch' || group.placement === 'pending'));
  const bareBranches = clusters.filter((group) => (group.status === 'invalid' || group.status === 'unknown') && group.placement === 'branch');
  const root = geometry.scaffold[0];
  const pendingBase = root ? { x: root.x1, y: root.y1 + (root.y2 - root.y1) * 0.45 } : null;
  const pendingEnd = pendingBase ? { x: pendingBase.x + 180, y: pendingBase.y - 100 } : null;
  const [layoutWidth, setLayoutWidth] = useState(240);
  const viewBox = treeViewBox(geometry, clusters.length > 0, layoutWidth);
  const [minX, minY, side] = viewBox.split(' ').map(Number);
  const groupLabels = layoutFallbackGroups(geometry.groups, { minX, minY, side, width: layoutWidth });
  // A 48dp diameter in the actual rendered square; include the largest leaf's
  // silhouette, too, so any two hit areas that overlap offer both candidates.
  const touchRadius = Math.max(52, side * 24.1 / Math.max(1, Math.min(layoutWidth, 300)));
  const leafVisuals = geometry.leaves.map((leaf) => {
    const anchor = leafAnchor(geometry, leaf);
    return { leaf, anchor, art: leafPresentation(leaf.sessionId, anchor.x, anchor.y, leaf.size) };
  });
  return (
    <View testID="tree-art-layout" onLayout={(event) => { const width = event.nativeEvent.layout.width; if (width > 0) setLayoutWidth(width); }}>
    <Svg {...nativeSvgContainerAccessibility} height={300} viewBox={viewBox} width="100%" testID="monthly-tree-geometry">
      {geometry.scaffold.map((s, index) => <G key={`s${index}`}><Path d={curvedSegment(s)} fill="none" stroke="#76503f" strokeWidth={s.width + geometry.trunkWidth} strokeLinecap="round" /><Path d={curvedSegment(s)} fill="none" stroke="#d2a486" strokeWidth={Math.max(3, (s.width + geometry.trunkWidth) * 0.22)} strokeLinecap="round" opacity={0.7} /></G>)}
      {geometry.branches.map((s) => <TreeButton key={s.workItemId} label={`Nhánh ${titles.get(s.workItemId) ?? 'công việc'}`} onPress={() => onBranch(s.workItemId)} testID={`monthly-tree-branch-${s.workItemId}`}><Line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke="transparent" strokeWidth={150} strokeLinecap="round" /><Path d={curvedSegment(s)} fill="none" stroke="#76503f" strokeWidth={s.width + 5} strokeLinecap="round" /><Path d={curvedSegment(s)} fill="none" stroke="#d2a486" strokeWidth={3} strokeLinecap="round" opacity={0.7} /></TreeButton>)}
      {geometry.pendingStem ? <Line testID="monthly-tree-pending-stem" x1={geometry.pendingStem.x1} y1={geometry.pendingStem.y1} x2={geometry.pendingStem.x2} y2={geometry.pendingStem.y2} stroke="#70b7ce" strokeWidth={geometry.pendingStem.width} strokeDasharray="12 8" strokeLinecap="round" /> : null}
      {leafVisuals.map(({ leaf, anchor, art }) => {
        const nearby = leafVisuals.filter((other) => Math.hypot(other.art.cx - art.cx, other.art.cy - art.cy) <= 2 * touchRadius).map((other) => other.leaf.sessionId);
        return <TreeButton key={leaf.sessionId} label={details.has(leaf.sessionId) ? `Lá: ${sessionLabel(details.get(leaf.sessionId)!)}` : 'Lá: phiên chưa có dữ liệu'} onPress={() => nearby.length > 1 ? onGroup(nearby) : onLeaf(leaf.sessionId)}>
          <Circle testID={`tree-leaf-target-${leaf.sessionId}`} cx={art.cx} cy={art.cy} r={touchRadius} fill="transparent" />
          <Line testID={`tree-leaf-twig-${leaf.sessionId}`} pointerEvents="none" x1={anchor.x} y1={anchor.y} x2={art.cx} y2={art.cy} stroke={leaf.placement === 'pending' ? '#70b7ce' : '#76503f'} strokeWidth={4} strokeDasharray={leaf.placement === 'pending' ? '8 6' : undefined} />
          <Path pointerEvents="none" d={art.d} transform={`translate(5 7) rotate(${art.angle} ${art.cx} ${art.cy})`} fill={leaf.kind === 'withered' ? '#6f4934' : '#21536f'} opacity={leaf.opacity * 0.45} />
          <Path testID={`tree-leaf-shape-${leaf.sessionId}`} d={art.d} transform={`rotate(${art.angle} ${art.cx} ${art.cy})`} fill={leaf.kind === 'withered' ? '#9a6d42' : leaf.placement === 'pending' ? '#70b7ce' : color} opacity={leaf.opacity} stroke={leaf.placement === 'pending' ? '#245f7b' : '#ffffff'} strokeWidth={leaf.placement === 'pending' ? 3 : 2} strokeDasharray={leaf.placement === 'pending' ? '8 5' : undefined} />
          <Path pointerEvents="none" d={`M ${art.cx - 9} ${art.cy - 12} Q ${art.cx - 3} ${art.cy - 28} ${art.cx + 5} ${art.cy - 30}`} transform={`rotate(${art.angle} ${art.cx} ${art.cy})`} fill="none" stroke="#e4f8ff" strokeWidth={5} strokeLinecap="round" opacity={leaf.opacity * 0.65} />
        </TreeButton>;
      })}
      {groupLabels.map(({ group, x, y, radius }) => (
        <Line key={`twig-${group.id}`} pointerEvents="none" x1={group.x} y1={group.y} x2={x} y2={y}
          stroke={group.placement === 'pending' ? '#70b7ce' : '#76503f'} strokeWidth={radius * 0.1}
          strokeDasharray={group.placement === 'pending' ? '8 5' : undefined} />
      ))}
      {groupLabels.map(({ group, x, y, radius, touchRadius, fontSize }) => {
        const pending = group.placement === 'pending';
        const withered = group.kind === 'withered';
        const status = withered ? 'đã hủy' : group.kind === 'valid' ? 'hợp lệ' : 'nhiều trạng thái';
        const label = group.workItemId === null ? `Các cụm gần nhau, ${group.count} phiên`
          : `Nhóm ${group.count} phiên ${status}, ${titles.get(group.workItemId) ?? 'công việc'}${pending ? ', vùng chờ' : ''}`;
        const stroke = withered ? '#F6BF7D' : pending ? '#9ADDFB' : '#BDEFFF';
        return <TreeButton key={group.id} label={label} onPress={() => onGroup(group.sessionIds)} testID={`monthly-tree-group-${group.id}`}>
          <Circle cx={x} cy={y} r={touchRadius} fill="transparent" />
          <Circle cx={x} cy={y} r={radius} fill={withered ? '#65391F' : '#123857'} stroke={stroke}
            strokeWidth={radius * 0.1} strokeDasharray={pending ? `${radius * 0.38} ${radius * 0.24}` : undefined} />
          {group.count > 1
            ? <SvgText testID={`monthly-tree-group-count-${group.id}`} x={x} y={y + fontSize * 0.34}
                textAnchor="middle" fill="#FFFFFF" fontSize={fontSize} fontWeight="bold">{group.count}</SvgText>
            : <Path d={`M ${x - radius * 0.5} ${y + radius * 0.5} Q ${x - radius * 0.65} ${y - radius * 0.55} ${x + radius * 0.5} ${y - radius * 0.5} Q ${x + radius * 0.65} ${y + radius * 0.55} ${x - radius * 0.5} ${y + radius * 0.5}Z`} fill={stroke} />}
        </TreeButton>;
      })}
      {pendingBase && pendingEnd && drawable.some((group) => group.placement === 'pending') ? <Line testID="aggregate-pending-stem" x1={pendingBase.x} y1={pendingBase.y} x2={pendingEnd.x} y2={pendingEnd.y} stroke="#70b7ce" strokeWidth={8} strokeDasharray="12 8" /> : null}
      {drawable.map((group, index) => {
        const segment = geometry.scaffold[index % geometry.scaffold.length];
        if (!segment) return null;
        const origin = group.placement === 'pending' && pendingEnd ? pendingEnd : { x: segment.x2, y: segment.y2 };
        const angle = (index * 2.399963) % (Math.PI * 2);
        const x = Math.max(45, Math.min(955, origin.x + Math.cos(angle) * (70 + (index % 4) * 28)));
        const y = Math.max(45, Math.min(955, origin.y + Math.sin(angle) * (70 + (index % 4) * 28)));
        return <TreeButton key={group.id} label={`${clusterLabel(group)}, trên cây`} onPress={() => onCluster?.(group.id)}><Line testID={`aggregate-connection-${group.id}`} x1={origin.x} y1={origin.y} x2={x} y2={y} stroke={group.placement === 'pending' ? '#70b7ce' : '#46728b'} strokeWidth={5} /><Circle cx={x} cy={y} r={75} fill="transparent" /><Circle cx={x} cy={y} r={28} fill={group.status === 'cancelled' ? '#9a6d42' : group.placement === 'pending' ? '#70b7ce' : color} /><SvgText testID={`aggregate-count-${group.id}`} x={x} y={y + 7} textAnchor="middle" fill="#ffffff" fontSize={20} fontWeight="bold">{group.count}</SvgText></TreeButton>;
      })}
      {bareBranches.map((group, index) => {
        const segment = geometry.scaffold[(index + drawable.length) % geometry.scaffold.length];
        if (!segment) return null;
        const x = Math.max(45, Math.min(955, segment.x2 + (index % 2 === 0 ? 90 : -90)));
        const y = Math.max(45, Math.min(955, segment.y2 - 70));
        return <TreeButton key={group.id} label={`${clusterLabel(group)}, nhánh không có lá hợp lệ`} onPress={() => onCluster?.(group.id)} testID={`aggregate-bare-branch-${group.id}`}><Line x1={segment.x2} y1={segment.y2} x2={x} y2={y} stroke="transparent" strokeWidth={150} strokeLinecap="round" /><Line x1={segment.x2} y1={segment.y2} x2={x} y2={y} stroke="#46728b" strokeWidth={6} strokeDasharray="10 7" /><SvgText x={x} y={y - 8} textAnchor="middle" fill="#1E2A22" fontSize={22}>{group.count}</SvgText></TreeButton>;
      })}
    </Svg>
    </View>
  );
}

// Skia can fall back while loading, drawing, or resolving its image assets.
function VineFallback({ children, onVisible }: { children: ReactNode; onVisible: (visible: boolean) => void }) {
  useEffect(() => {
    onVisible(true);
    return () => onVisible(false);
  }, [onVisible]);
  return children;
}

export default function GardenScreen() {
  const { colors: themeColors, isDark } = useAppTheme();
  const narrow = useWindowDimensions().width < 355;
  const { profile, status } = useAuth();
  const { state: sessionState } = useSession();
  const router = useRouter();
  const { month: routeMonth } = useLocalSearchParams<{ month?: string }>();
  const userId = status === 'signedIn' ? profile?.id ?? '' : '';
  const [month, setMonth] = useState(() => typeof routeMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(routeMonth)
    ? routeMonth : currentMonth(profile?.timeZoneId));
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ViewState | null>(null);
  const { windEnabled, reduceMotion } = useDisplayPreferences();
  const [sceneHeight, setSceneHeight] = useState(580);
  const [showGuide, setShowGuide] = useState(false);
  const [fallbackVisible, setFallbackVisible] = useState(false);
  const [svgSelection, setSvgSelection] = useState<string | null>(null);
  const [peekSessionId, setPeekSessionId] = useState<string | null>(null);
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollOffset = useRef(0);
  const lookupReturn = useRef<LookupReturn | null>(null);

  const restoreScroll = useCallback((offset: number) => {
    const frame = requestAnimationFrame(() => scrollView.current?.scrollTo({ y: offset, animated: false }));
    return () => cancelAnimationFrame(frame);
  }, []);

  useFocusEffect(useCallback(() => {
    const previous = lookupReturn.current;
    lookupReturn.current = null;
    if (!userId) {
      clearMonthlyTreeCache();
      return;
    }

    const resume = previous?.userId === userId && previous.month === month && previous.attempt === attempt ? previous : null;
    // A revoked session or replaced first page must go through normal validation.
    if (resume && peekMonthlyTree(userId, month)?.snapshot === resume.snapshot) {
      return restoreScroll(resume.offset);
    }
    if (!resume) setShowGuide(false);

    const controller = new AbortController();
    setState({ userId, month, attempt, data: null, loading: true, error: false });
    getMonthlyTree(userId, month, controller.signal).then((data) => {
      if (!controller.signal.aborted) {
        setState({ userId, month, attempt, data, loading: false, error: false, restoreOffset: resume?.offset });
      }
    }).catch((error: unknown) => {
      const response = (error as { response?: { status?: number; data?: { code?: string } } })?.response;
      const quota = response?.status === 429 && response.data?.code === 'TREE_EMPTY_MONTH_QUOTA';
      if (!controller.signal.aborted) setState({ userId, month, attempt, data: null, loading: false, error: true, quota });
    });
    return () => controller.abort();
  }, [userId, month, attempt, restoreScroll]));
  useEffect(() => () => clearMonthlyTreeCache(), [userId]);

  const current = state?.userId === userId && state.month === month && state.attempt === attempt ? state : null;
  const data = current?.data;
  const restoreOffset = current?.restoreOffset;
  useEffect(() => {
    if (data && restoreOffset !== undefined) return restoreScroll(restoreOffset);
  }, [data, restoreOffset, restoreScroll]);

  const snapshot = data?.snapshot;
  const vineIdentity = useMemo(() => snapshot ? { seed: snapshot.seed, month: snapshot.month, rulesVersion: snapshot.rulesVersion } : null, [snapshot]);
  const sessionTypes = useMemo(() => snapshot ? getScoredSessionTypes(snapshot) : new Map<string, string | null>(), [snapshot]);
  const sessionQualities = useMemo(() => snapshot ? getScoredSessionQualities(snapshot) : new Map<string, number | null>(), [snapshot]);
  const aggregate = !!snapshot && snapshot.totalSessions > 100 && Array.isArray(snapshot.clusters) && !!snapshot.snapshotToken;
  const treeSessions = snapshot?.items.flatMap((item) => item.sessions) ?? [];
  const completePage = !!snapshot && snapshot.totalSessions <= 100 && !snapshot.nextCursor
    && treeSessions.length === snapshot.totalSessions;
  const unsupported = snapshot !== undefined && snapshot.rulesVersion !== 1;
  const creditUnavailable = snapshot !== undefined && (snapshot.creditOverflow || typeof snapshot.totalCredit !== 'number' || !Number.isFinite(snapshot.totalCredit));
  const geometry = useMemo(() => {
    if (!snapshot || unsupported || creditUnavailable) return null;
    // Never present the first page of a month as the entire canopy.
    try { return generateMonthlyTree(toTreeInput(completePage ? snapshot : { ...snapshot, items: [] })); } catch { return null; }
  }, [snapshot, unsupported, creditUnavailable, completePage]);
  const density = useMemo(() => geometry && gardenDensity(geometry), [geometry]);
  const vineEligible = density?.svgCrown || density?.groupedVine;
  const crowded = useMemo(() => {
    if (!density?.svgCrown || !geometry) return false;
    const leaves = makeSkiaScene(geometry, sessionTypes, sessionQualities).leaves;
    return leaves.some((leaf, index) => leaves.slice(index + 1).some(other =>
      Math.hypot(leaf.center.x - other.center.x, leaf.center.y - other.center.y) < (leaf.radius + other.radius) * 0.7));
  }, [density, geometry, sessionTypes, sessionQualities]);
  const selectionKey = JSON.stringify([userId, month]);
  const forceSvg = (Platform.OS === 'android' || Platform.OS === 'ios') && svgSelection === selectionKey;
  const vineMain = !forceSvg && vineEligible && !!vineIdentity;
  const vineVisible = vineMain && !fallbackVisible;
  const hasCounts = aggregate || (vineVisible ? density?.vineHasCounts
    : crowded || density?.fallback.groups.some(group => group.count > 1));
  const treeTitles = new Map((snapshot?.items ?? []).map((item) => [item.id, item.title ?? UNKNOWN_TITLE] as const));
  const treeDetails = new Map(treeSessions.map((session) => [session.id, session] as const));
  const knownCredits = treeSessions.flatMap((session) =>
    session.status !== 'unknown' && !(session.status === 'cancelled' && session.qualityScore == null)
      && typeof session.creditedSeconds === 'number' && Number.isFinite(session.creditedSeconds)
      ? [Math.max(0, session.creditedSeconds)] : []);
  const incompleteCredits = snapshot?.partial || knownCredits.length < (snapshot?.totalSessions ?? 0);
  const creditLabel = aggregate || knownCredits.length === 0 ? 'Chưa đủ dữ liệu về thời gian được cộng'
    : `${formatCredit(knownCredits.reduce((sum, seconds) => sum + seconds, 0))} được cộng${incompleteCredits ? ' trong dữ liệu hiện có' : ''}`;
  const type = snapshot ? dominantTreeType(snapshot) : null;
  const color = type ? palette[type] ?? '#3c8bab' : '#3c8bab';
  const hasSessions = !!snapshot?.totalSessions;
  const hasWaiting = !!geometry?.pendingStem || aggregate && !!snapshot?.clusters?.some((group) => group.placement === 'pending');
  const hasCancelled = !!snapshot?.cancelledCount || !!geometry?.leaves.some((leaf) => leaf.kind === 'withered')
    || aggregate && !!snapshot?.clusters?.some((group) => group.status === 'cancelled');
  const emptyPot = !!geometry && snapshot?.totalSessions === 0 && !snapshot.partial
    && snapshot.unknownMonthCount === 0 && !hasCancelled && !treeSessions.length
    && !snapshot.clusters?.length && snapshot.totalCredit === 0 && !data?.cached;
  const noLeafPot = !emptyPot && !!geometry && !aggregate
    && geometry.leaves.length === 0 && geometry.groups.length === 0 && !snapshot?.clusters?.length;
  const emptyCurrentMonth = emptyPot && currentMonth(profile?.timeZoneId) === month;
  const canStart = emptyCurrentMonth && sessionState.kind !== 'active';
  const emptyCaption = snapshot?.totalSessions === 0
    ? snapshot.partial || snapshot.unknownMonthCount > 0
      ? 'Chưa đủ dữ liệu để thể hiện phiên trong tháng này.'
      : emptyCurrentMonth && sessionState.kind === 'active'
        ? 'Hoàn thành phiên đang chạy để xem kết quả ở đây.'
        : 'Tháng này chưa có phiên tập trung'
    : noLeafPot && hasSessions
      ? 'Hoàn thành phiên đủ ngưỡng để mọc chiếc lá đầu tiên.'
      : null;

  const openLookup = (scope?: LookupScope) => {
    if (!snapshot || !hasSessions) return;
    lookupReturn.current = { userId, month, attempt, snapshot, offset: scrollOffset.current };
    router.push({ pathname: '/garden-sessions', params: { month, ...scope } });
  };
  const openLeaves = (ids: string[]) => {
    if (ids.length === 1 && treeDetails.has(ids[0])) {
      setPeekSessionId(ids[0]);
      return;
    }
    openLookup({ sessionIds: JSON.stringify(ids) });
  };
  const openBranch = (workItemId: string) => openLookup({ workItemId, placement: 'branch' });
  const peekSession = peekSessionId ? treeDetails.get(peekSessionId) ?? null : null;
  const treeFallback = geometry && snapshot && density ? (density.svgCrown ? <GardenTreeScene
    geometry={geometry}
    color={color}
    groupedLeaves={crowded}
    sessionTypes={sessionTypes}
    sessionQualities={sessionQualities}
    titles={treeTitles}
    leafLabel={(id) => treeDetails.has(id) ? `Lá: ${sessionLabel(treeDetails.get(id)!)}` : 'Lá: phiên chưa có dữ liệu'}
    onLeaf={(id) => openLeaves([id])}
    onGroup={openLeaves}
    onBranch={openBranch}
    onWaiting={(workItemId) => openLookup({ workItemId, placement: 'pending' })}
  /> : <TreeArt
    geometry={density.fallback}
    color={color}
    titles={treeTitles}
    details={treeDetails}
    clusters={aggregate ? snapshot.clusters : []}
    onCluster={(clusterId) => openLookup({ clusterId })}
    onLeaf={(id) => openLeaves([id])}
    onBranch={openBranch}
    onGroup={openLeaves}
  />) : null;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: themeColors.background }]}>
      <ScrollView
        ref={scrollView}
        testID="garden-scroll"
        showsVerticalScrollIndicator={false}
        onLayout={({ nativeEvent: { layout } }) => {
          const available = Math.round(layout.height - 116);
          setSceneHeight(Math.max(340, Math.min(available, Math.round(layout.width * 1.74), 820)));
        }}
        contentContainerStyle={styles.content}
        scrollEventThrottle={16}
        onScroll={(event) => { scrollOffset.current = event.nativeEvent.contentOffset.y; }}
      >
        <View style={[styles.header, narrow && styles.compactPadding, vineMain && styles.overlayHeader]}>
          {vineMain ? (
            <LinearGradient
              colors={
                isDark
                  ? ['rgba(7, 17, 32, 0.72)', 'rgba(7, 17, 32, 0.24)', 'transparent']
                  : ['rgba(246, 243, 236, 0.82)', 'rgba(246, 243, 236, 0.28)', 'transparent']
              }
              pointerEvents="none"
              style={styles.headerFade}
            />
          ) : null}
          <View style={styles.monthRow}>
            <Pressable accessibilityLabel="Tháng trước" accessibilityRole="button" onPress={() => { setPeekSessionId(null); setMonth((value) => shiftMonth(value, -1)); }} style={({ pressed }) => [styles.monthButton, pressed && styles.pressed]}>
              <Ionicons accessible={false} name="chevron-back" size={22} color={themeColors.text} />
            </Pressable>
            <Text style={[styles.monthText, { color: themeColors.text }, narrow && styles.compactTitle]} accessibilityRole="header" accessibilityLiveRegion="polite">Tháng {Number(month.slice(5))}, {month.slice(0, 4)}</Text>
            <Pressable accessibilityLabel="Tháng sau" accessibilityRole="button" onPress={() => { setPeekSessionId(null); setMonth((value) => shiftMonth(value, 1)); }} style={({ pressed }) => [styles.monthButton, pressed && styles.pressed]}>
              <Ionicons accessible={false} name="chevron-forward" size={22} color={themeColors.text} />
            </Pressable>
          </View>
        </View>
        {(!current || current.loading) ? (
          <View accessibilityLabel="Đang tải dữ liệu cây" style={styles.notice}>
            <ActivityIndicator color={themeColors.primary} />
            <Text style={[styles.body, { color: themeColors.text }]}>Đang tải dữ liệu cây…</Text>
          </View>
        ) : null}
        {current?.error ? (
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={[styles.body, { color: themeColors.text }]}>{current.quota ? 'Đã đạt giới hạn cây tháng trống. Bạn vẫn có thể xem các tháng đã lưu hoặc có phiên.' : 'Không tải được dữ liệu cây tháng này.'}</Text>
            {!current.quota ? <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)} style={({ pressed }) => [styles.action, styles.actionInline, { borderBottomColor: themeColors.hairline }, pressed && styles.pressed]}><Text style={[styles.actionText, { color: themeColors.primary }]}>Thử lại</Text></Pressable> : null}
          </View>
        ) : null}
        {geometry ? (
          <View style={[styles.treeSection, (emptyPot || noLeafPot) && styles.emptySection]} testID="garden-tree-section">
            <View style={styles.treeStage}>
              {emptyPot || noLeafPot
                ? <View style={{ height: sceneHeight - 96 }} testID={emptyPot ? 'garden-empty-pot' : 'garden-no-leaf-pot'}>
                    <WelcomeScene emptyPot />
                  </View>
                : vineMain && vineIdentity && density
                ? <NightSceneContext.Provider value={{ sceneMode: 'garden', sceneHeight, windEnabled: windEnabled && !reduceMotion, onOpenSessions: openLeaves, workItemTitles: treeTitles }}>
                    <SkiaTreePreview geometry={geometry} identity={vineIdentity} color={color}
                      sessionTypes={sessionTypes} sessionQualities={sessionQualities}
                      groupedLeaves={density.groupedVine}
                      fallback={<VineFallback onVisible={setFallbackVisible}>{treeFallback}</VineFallback>} />
                  </NightSceneContext.Provider>
                : treeFallback}
            </View>
            {emptyCaption ? <Text style={[styles.emptyCaption, { color: themeColors.muted }]}>{emptyCaption}</Text> : null}
            {canStart ? (
              <Button
                label="Chọn việc để tập trung" icon="timer-outline"
                onPress={() => router.push('/focus')} style={styles.startButton}
              />
            ) : null}
          </View>
        ) : null}
        <View style={[styles.ground, { backgroundColor: themeColors.background }, narrow && styles.compactPadding]}>
        {unsupported ? <Text accessibilityRole="alert" style={[styles.body, { color: themeColors.text }]}>Cần cập nhật ứng dụng để xem cây tháng này</Text> : null}
        {creditUnavailable ? <Text accessibilityRole="alert" style={[styles.body, { color: themeColors.text }]}>Không thể tính tổng tăng trưởng của tháng này. Bạn vẫn có thể xem các phiên.</Text> : null}
        {snapshot && !unsupported && !creditUnavailable && !geometry ? <Text accessibilityRole="alert" style={[styles.body, { color: themeColors.text }]}>Dữ liệu cây chưa hợp lệ. Vui lòng thử lại.</Text> : null}
        {!geometry && emptyCaption ? <Text style={[styles.body, { color: themeColors.text }]}>{emptyCaption}</Text> : null}
        {hasSessions && snapshot ? (
            <Pressable accessibilityRole="button" onPress={() => openLookup()} style={({ pressed }) => [styles.action, { borderBottomColor: themeColors.hairline }, pressed && styles.pressed]}>
              <Text style={[styles.actionText, { color: themeColors.primary }]}>Xem phiên tháng này</Text>
              <Ionicons accessible={false} name="chevron-forward" size={18} color={themeColors.muted} />
            </Pressable>
        ) : null}
        {hasSessions && snapshot ? (
          <Text testID="garden-summary" style={[styles.summary, { color: themeColors.muted }]}>{snapshot.totalSessions} phiên · {creditLabel}</Text>
        ) : null}
        {geometry && hasSessions ? (
          <View style={styles.controls}>
            <Pressable accessibilityRole="button" aria-expanded={showGuide} accessibilityState={{ expanded: showGuide }} onPress={() => setShowGuide((value) => !value)} accessibilityLabel="Cách đọc cây" style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}>
              <Ionicons accessible={false} name={showGuide ? 'chevron-up' : 'information-circle-outline'} size={18} color={themeColors.primary} />
              <Text style={[styles.secondaryText, { color: themeColors.primary }]}>Cách đọc cây</Text>
            </Pressable>
            {(Platform.OS === 'android' || Platform.OS === 'ios') && vineEligible && vineIdentity ? (
              <Pressable accessibilityRole="button" onPress={() => setSvgSelection(forceSvg ? null : selectionKey)} style={({ pressed }) => [styles.secondaryAction, styles.vinePill, { borderColor: themeColors.border, backgroundColor: themeColors.surface }, pressed && styles.pressed]}>
                <Text style={[styles.secondaryText, { color: themeColors.primary }]}>{forceSvg ? 'Xem cây leo' : 'Trở lại cây tương tác'}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {showGuide && geometry ? (
          <View style={[styles.guide, { backgroundColor: themeColors.surface, borderColor: themeColors.border }]}>
            <Text style={[styles.noteText, { color: themeColors.muted }]}>Cây cao dần theo tăng trưởng tích lũy của tháng.</Text>
            {density?.svgCrown && !hasCounts && geometry.leaves.some((leaf) => leaf.kind === 'valid') ? <Text style={[styles.noteText, { color: themeColors.muted }]}>Lá lớn hơn biểu thị điểm cao hơn trong cùng loại công việc. Mở phiên để xem điểm cụ thể.</Text> : null}
            {hasWaiting ? <Text style={[styles.noteText, { color: themeColors.muted }]}>Nét đứt nối các phiên đang chờ công việc đóng.</Text> : null}
            {hasCancelled ? <Text style={[styles.noteText, { color: themeColors.muted }]}>Lá hổ phách là phiên đã hủy.</Text> : null}
            {hasCounts ? <Text style={[styles.noteText, { color: themeColors.muted }]}>Số trên cụm cho biết có bao nhiêu phiên ở đó. Nhấn vào số để xem các phiên trong cụm.</Text> : null}
            {!vineVisible && density?.fallback.groups.some(group => group.workItemId === null) ? <Text style={[styles.noteText, { color: themeColors.muted }]}>Các cụm gần nhau có thể gộp phiên cùng trạng thái của nhiều công việc.</Text> : null}
            <Text style={[styles.noteText, { color: themeColors.muted }]}>Các phiên chưa có lá vẫn xem được trong danh sách.</Text>
          </View>
        ) : null}
        {data?.cached ? <Text accessibilityRole="alert" style={[styles.noteText, { color: themeColors.muted }]}>Dữ liệu lần cuối đã tải · {new Date(data.loadedAt).toLocaleString('vi-VN')}</Text> : null}
        {snapshot && !snapshot.materialized ? <Text style={[styles.noteText, { color: themeColors.muted }]}>Cây cơ sở chưa được lưu hoặc cố định cho tháng này.</Text> : null}
        {snapshot && (snapshot.partial || snapshot.unknownMonthCount > 0 || snapshot.streakIncomplete) ? <Text style={[styles.noteText, { color: themeColors.muted }]}>Cây được dựng từ dữ liệu hiện có. {snapshot.unknownMonthCount > 0 ? `${snapshot.unknownMonthCount} phiên chưa xác định được tháng. ` : ''}{snapshot.streakIncomplete ? 'Chuỗi ngày có thể chưa đầy đủ.' : ''}</Text> : null}
        {snapshot && !aggregate && treeSessions.length < snapshot.totalSessions ? <Text style={[styles.noteText, { color: themeColors.muted }]}>Đã tải {treeSessions.length} / {snapshot.totalSessions} phiên của tháng.</Text> : null}
        {geometry?.branchesTruncated ? <Text style={[styles.noteText, { color: themeColors.muted }]}>Một số nhánh được thu gọn trong hình. Bạn có thể xem các phiên theo trang.</Text> : null}
        </View>
      </ScrollView>
      {peekSession ? (
        <BottomSheet
          closeTestID="garden-leaf-peek-close"
          onClose={() => setPeekSessionId(null)}
          testID="garden-leaf-peek"
          title={peekSession.workItemTitleAtScoring ?? UNKNOWN_TITLE}
          visible
        >
          <Text style={[styles.body, { color: themeColors.muted }]}>
            {[
              peekSession.localDate ?? 'Chưa rõ ngày',
              typeof peekSession.creditedSeconds === 'number' && Number.isFinite(peekSession.creditedSeconds)
                ? `${Math.round(peekSession.creditedSeconds / 60)} phút`
                : null,
              peekSession.status !== 'unknown' && typeof peekSession.qualityScore === 'number'
                ? `Chất lượng ${Math.round(peekSession.qualityScore * 100)}%`
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <Text style={[styles.noteText, { color: themeColors.text }]}>
            {peekSession.placement === 'pending' && peekSession.status === 'valid'
              ? 'Lá sẽ lên nhánh khi bạn đóng công việc này.'
              : describe(peekSession)}
          </Text>
          <Button
            icon="document-text-outline"
            label="Xem chi tiết phiên"
            onPress={() => {
              const id = peekSession.id;
              setPeekSessionId(null);
              router.push({ pathname: '/session/[id]', params: { id } });
            }}
            testID="garden-leaf-peek-detail"
          />
        </BottomSheet>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, width: '100%', maxWidth: 620, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, minHeight: 58 },
  headerFade: { position: 'absolute', left: 0, right: 0, top: 0, height: 84 },
  compactPadding: { paddingHorizontal: 10 },
  compactTitle: { fontSize: 17, lineHeight: 23 },
  overlayHeader: { position: 'absolute', left: 0, top: 0, right: 0, zIndex: 1 },
  monthRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthButton: { minWidth: 46, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  monthText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 19, lineHeight: 26, color: colors.text, textAlign: 'center', fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.6 },
  treeSection: { flexGrow: 1, justifyContent: 'flex-end', gap: 8 },
  treeStage: { overflow: 'hidden' },
  emptySection: { justifyContent: 'flex-start', gap: 16 },
  startButton: { marginHorizontal: 20, marginBottom: 16 },
  emptyCaption: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center', paddingHorizontal: 20, paddingBottom: 12 },
  ground: { backgroundColor: colors.background, paddingHorizontal: 20, paddingTop: spacing.xs, paddingBottom: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginLeft: 'auto' },
  secondaryAction: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 5 },
  vinePill: { minHeight: 34, paddingHorizontal: spacing.sm, borderRadius: radius.pill, borderWidth: 1 },
  secondaryText: { flexShrink: 1, color: colors.primary, fontFamily: fonts.medium, fontSize: 12, lineHeight: 19 },
  guide: { width: '100%', borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: 4, marginTop: 4 },
  summary: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 12, lineHeight: 19, color: colors.muted, fontVariant: ['tabular-nums'] },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23, color: colors.text },
  noteText: { width: '100%', fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.muted },
  notice: { paddingHorizontal: 20, paddingVertical: 24, gap: 12, alignItems: 'flex-start' },
  action: { width: '100%', minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline },
  actionInline: { alignSelf: 'flex-start' },
  actionText: { flexShrink: 1, color: colors.primary, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
});
