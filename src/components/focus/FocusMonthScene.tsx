import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useContext, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { WelcomeScene } from '@/components/auth/WelcomeScene';
import { NightSceneContext } from '@/components/garden/NightSceneContext';
import SkiaTreePreview from '@/components/garden/SkiaTreePreview';
import { getScoredSessionQualities, getScoredSessionTypes } from '@/components/garden/skia-leaf-styles';
import { useAuth } from '@/context/auth-context';
import { useDisplayPreferences } from '@/context/display-preferences';
import { generateMonthlyTree } from '@/domain/monthly-tree-engine';
import { getMonthlyTree, type TreeLoad } from '@/services/monthly-tree-service';
import { toTreeInput } from '@/services/monthly-tree-view';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, treeWorld as world } from '@/theme/tokens';
import ActiveGrowthTree from './ActiveGrowthTree';

type Props = {
  sessionId: string;
  sceneHeight: number;
  minute: number;
  progress: number;
  progressLabel: string;
};

function monthAt(minute: number, timeZone?: string) {
  const now = new Date(minute * 60_000);
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit' }).formatToParts(now);
    return `${parts.find(part => part.type === 'year')?.value}-${parts.find(part => part.type === 'month')?.value}`;
  } catch {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
}

function monthPreview({ snapshot, cached }: TreeLoad) {
  const { seed, month, rulesVersion, totalSessions, creditOverflow, totalCredit } = snapshot;
  // The Garden vine only supports individual leaves. Never draw the first
  // page of an aggregate month as if it were the entire tree.
  const creditUnavailable = creditOverflow || typeof totalCredit !== 'number' || !Number.isFinite(totalCredit);
  if (rulesVersion !== 1 || creditUnavailable || totalSessions > 100) return null;
  try {
    const geometry = generateMonthlyTree(toTreeInput(snapshot));
    const waiting = new Set(geometry.leaves.filter(leaf => leaf.placement === 'pending').map(leaf => leaf.workItemId));
    const count = geometry.leaves.length;
    if (!count || count > 40 || waiting.size > 4 || geometry.groups.length || geometry.branchesTruncated) return null;
    const summary = [`${count} lá`, waiting.size ? `${waiting.size} việc đang chờ` : '',
      snapshot.partial ? 'Dữ liệu một phần' : '', cached ? 'Bản lưu' : ''].filter(Boolean).join(' · ');
    return {
      summary,
      tree: (
        <SkiaTreePreview
          key={JSON.stringify([month, seed])}
          geometry={geometry}
          identity={{ seed, month, rulesVersion }}
          color={world.leaf}
          sessionTypes={getScoredSessionTypes(snapshot)}
          sessionQualities={getScoredSessionQualities(snapshot)}
          fallback={<FallbackPlant />}
        />
      ),
    };
  } catch {
    return null;
  }
}

function FallbackPlant({ value }: { value?: number }) {
  const scene = useContext(NightSceneContext);
  const progress = value ?? (scene?.sceneMode === 'focus' ? scene.progress : 0);
  const scale = 0.45 + 0.55 * progress;
  return (
    <View style={styles.plant}>
      <Svg width={235} height={200} viewBox="0 0 176 150">
        <Path d="M88 123 Q83 92 88 47" stroke="#BE8152" strokeWidth={4} fill="none" />
        <Path d="M88 106 C58 108 48 92 49 80 C68 79 84 86 88 106 M87 86 C115 87 128 73 128 61 C109 61 94 67 87 86" fill="#448ACC" />
        <Path
          testID="temporary-leaf-fallback" d="M88 47 C75 34 84 22 103 14 C105 32 102 43 88 47Z"
          transform={`translate(88 47) scale(${scale}) translate(-88 -47)`}
          stroke="#76F4FF" strokeDasharray="3 3" strokeWidth={2}
          fill="#52CFFF" fillOpacity={0.1 + 0.4 * progress}
        />
        <Path d="M65 122 L111 122 L105 142 L71 142 Z" fill="#A87A5A" />
      </Svg>
    </View>
  );
}

export default function FocusMonthScene({ sessionId, sceneHeight, minute, progress, progressLabel }: Props) {
  const { colors: palette } = useAppTheme();
  const { profile, status } = useAuth();
  const { windEnabled } = useDisplayPreferences();
  const userId = status === 'signedIn' ? profile?.id : null;
  const month = useMemo(() => monthAt(minute, profile?.timeZoneId), [minute, profile?.timeZoneId]);
  const [result, setResult] = useState<{ userId: string; month: string; data: TreeLoad | null } | null>(null);

  useFocusEffect(useCallback(() => {
    setResult(null);
    if (!userId) return;
    const controller = new AbortController();
    getMonthlyTree(userId, month, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ userId, month, data });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ userId, month, data: null });
    });
    return () => controller.abort();
  }, [userId, month]));

  const current = result?.userId === userId && result?.month === month ? result : null;
  const data = current?.data;
  // A clock tick changes only the temporary leaf. Keep the preview element,
  // geometry and score maps stable until a different snapshot arrives.
  const preview = useMemo(() => data ? monthPreview(data) : null, [data]);
  const loading = userId && !current;
  const snapshot = data?.snapshot;
  const empty = snapshot?.totalSessions === 0 && !snapshot.partial && !snapshot.unknownMonthCount
    && snapshot.rulesVersion === 1 && !snapshot.creditOverflow && snapshot.totalCredit === 0
    && !snapshot.cancelledCount && !snapshot.clusters?.length && !snapshot.items.some(item => item.sessions.length)
    && !data?.cached;
  const noLeaves = useMemo(() => {
    if (preview || empty || !snapshot || snapshot.rulesVersion !== 1 || snapshot.creditOverflow
      || snapshot.partial || snapshot.unknownMonthCount > 0 || snapshot.totalSessions <= 0
      || snapshot.totalSessions > 100 || snapshot.clusters?.length) return false;
    try { return generateMonthlyTree(toTreeInput(snapshot)).leaves.length === 0; } catch { return false; }
  }, [empty, preview, snapshot]);

  // One accessible progress indicator. The dashed leaf itself belongs to the
  // moving vine in Skia, never to the persisted collection of scored leaves.
  const label = preview?.summary ?? (loading ? 'Đang tải cây…' : empty
    ? 'Chờ kết quả phiên' : 'Cây minh họa tạm');
  return (
    <View style={{ backgroundColor: palette.backgroundDeep }}>
      <View
        accessible
        accessibilityLabel={`Lá tạm · ${progressLabel} · ${label}`}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
        style={[styles.stage, { height: sceneHeight }]}
        testID="session-progress-tree"
      >
        {loading ? <ActivityIndicator color={palette.primary} /> : preview ? (
          <NightSceneContext.Provider value={{ sceneMode: 'focus', sceneHeight, progress, windEnabled }}>
            {preview.tree}
          </NightSceneContext.Provider>
        ) : empty || noLeaves ? (
          <WelcomeScene temporaryProgress={progress} />
        ) : (
          <View style={styles.plant}>
            <ActiveGrowthTree sessionId={sessionId} progress={progress} fallback={<FallbackPlant value={progress} />} />
          </View>
        )}
      </View>
      <LinearGradient
        colors={['transparent', `${palette.background}E6`, palette.background]}
        pointerEvents="none"
        style={styles.heading}
      >
        {empty ? <Text style={[styles.summary, { color: palette.muted }]}>Lá tạm · {label}</Text> : (
          <>
            <Text style={[styles.summary, { color: palette.text }]}>Tháng {Number(month.slice(5))}</Text>
            <View style={[styles.dot, { backgroundColor: palette.warm }]} />
            <Text style={[styles.summary, { color: palette.muted }]}>{label}</Text>
          </>
        )}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    flexWrap: 'wrap', columnGap: 7, paddingTop: 22, paddingBottom: 8, paddingHorizontal: 10,
  },
  dot: { width: 4, height: 4, borderRadius: 2 },
  summary: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 12, lineHeight: 18 },
  stage: { width: '100%', justifyContent: 'center' },
  plant: { alignItems: 'center', paddingBottom: 12 },
});
