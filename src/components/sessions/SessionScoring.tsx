import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import type { SessionScoringData } from '@/core/api/types';
import { formatDuration } from '@/services/session-time';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, spacing, text } from '@/theme/tokens';

// Treat missing fields defensively: an old server must not be presented as a
// session scored zero. The API remains the source of all displayed values.
export function SessionScoring({
  data,
  active = false,
  collapsible = false,
}: {
  data: SessionScoringData;
  active?: boolean;
  collapsible?: boolean;
}) {
  const { colors } = useAppTheme();
  const [expanded, setExpanded] = useState(!collapsible);
  if (active) return null;

  if (data.scoringStatus !== 'Scored') {
    return <Card><Text style={[styles.notice, { color: colors.muted }]} testID="scoring-unavailable">Chưa có dữ liệu chấm điểm cho phiên này.</Text></Card>;
  }

  const seconds = (value: number | null | undefined) =>
    typeof value === 'number' && Number.isFinite(value) ? formatDuration(value) : 'Chưa có dữ liệu';
  const quality = typeof data.qualityScore === 'number' && Number.isFinite(data.qualityScore)
    ? `${Math.round(data.qualityScore * 100)}%` : 'Chưa có dữ liệu';
  const growth = typeof data.growthDelta === 'number' && Number.isFinite(data.growthDelta)
    ? new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(data.growthDelta)
    : 'Chưa có dữ liệu';
  const flags = data.scoringFlags ?? [];
  const hasEvidenceNotice = flags.length > 0;

  return (
    <Card>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: colors.muted }]}>Kết quả tập trung</Text>
          {!expanded ? (
            <Text style={[styles.summaryLine, { color: colors.text }]} testID="scoring-summary-line">
              Chất lượng {quality} · {seconds(data.creditedSeconds)} được tính
            </Text>
          ) : null}
        </View>
        {collapsible ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((prev) => !prev)}
            scaleTo={0.96}
            style={styles.toggle}
            testID="scoring-details-toggle"
          >
            <Text style={[styles.toggleLabel, { color: colors.primary }]}>
              {expanded ? 'Thu gọn' : 'Chi tiết'}
            </Text>
            <Ionicons
              color={colors.primary}
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={15}
            />
          </PressableScale>
        ) : null}
      </View>
      {expanded ? (
        <>
          <Row label="Thời gian hiệu dụng" value={seconds(data.effectiveSeconds)} testID="scoring-effective" />
          <Row label="Chất lượng" value={quality} testID="scoring-quality" />
          <Row label="Thời gian được tính" value={seconds(data.creditedSeconds)} testID="scoring-credited" />
          <Row label="Tăng trưởng" value={growth} testID="scoring-growth" last />
          {hasEvidenceNotice ? <Text style={[styles.notice, { color: colors.muted }]} testID="scoring-note">Dữ liệu phiên có thể chưa đầy đủ hoặc chưa chính xác.</Text> : null}
        </>
      ) : null}
    </Card>
  );
}

function Row({ label, value, testID, last }: { label: string; value: string; testID: string; last?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline }]}>
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.text }]} testID={testID}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.xs },
  headerCopy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  summaryLine: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 6 },
  toggleLabel: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm, paddingVertical: spacing.sm },
  label: { ...text.small, flex: 1 },
  value: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20, textAlign: 'right', flexShrink: 1, fontVariant: ['tabular-nums'] },
  notice: { ...text.small, marginTop: spacing.sm },
});
