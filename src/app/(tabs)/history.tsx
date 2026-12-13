import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { Pill, type PillTone } from '@/components/ui/Pill';
import { ProgressRing, type ProgressTone } from '@/components/ui/ProgressRing';
import { SampleBadge } from '@/components/ui/SampleBadge';
import { StatTile } from '@/components/ui/StatTile';
import {
  sampleFocusSessions,
  sampleWeekSummary,
  type SampleFocusSession,
  type SampleFocusStatus,
} from '@/data/sample-focus-sessions';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, gradients, lightColors, lightGradients, radius, shadows, spacing, text, type AppColors } from '@/theme/tokens';

function statusTone(status: SampleFocusStatus): PillTone {
  switch (status) {
    case 'Hoàn thành':
      return 'moss';
    case 'Kết thúc sớm':
      return 'accent';
    default:
      return 'danger';
  }
}

function scoreTone(score: number): ProgressTone {
  if (score >= 80) {
    return 'moss';
  }
  if (score >= 65) {
    return 'primary';
  }
  return 'accent';
}

function groupSessions(sessions: SampleFocusSession[]) {
  const groups: { label: string; sessions: SampleFocusSession[] }[] = [];
  for (const session of sessions) {
    const existing = groups.find((group) => group.label === session.dateLabel);
    if (existing) {
      existing.sessions.push(session);
    } else {
      groups.push({ label: session.dateLabel, sessions: [session] });
    }
  }
  return groups;
}

export default function HistoryScreen() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const groups = groupSessions(sampleFocusSessions);
  const maxMinutes = Math.max(...sampleWeekSummary.days.map((day) => day.minutes), 1);

  return (
    <Screen
      eyebrow="Nhật ký"
      subtitle="Nhìn lại những khoảng thời gian bạn đã dành cho sự tập trung."
      title="Lịch sử"
    >
      <LinearGradient
        colors={colors === lightColors ? lightGradients.warm : gradients.warm}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.weekHero}
      >
        <View style={styles.heroTop}>
          <View style={styles.heroCopy}>
            <Text style={styles.heroEyebrow}>Tuần này</Text>
            <Text style={styles.heroTitle}>Nhịp chạy của tuần</Text>
          </View>
          <SampleBadge />
        </View>

        <View style={styles.statsRow}>
          <StatTile
            icon="checkmark-done-outline"
            label="phiên đã ghi"
            value={String(sampleWeekSummary.sessions)}
          />
          <StatTile
            icon="hourglass-outline"
            label="phút tập trung"
            value={String(sampleWeekSummary.minutes)}
          />
          <StatTile
            icon="sparkles-outline"
            label="điểm trung bình"
            value={String(sampleWeekSummary.averageScore)}
          />
        </View>

        <View style={styles.chart} accessibilityLabel="Biểu đồ phút tập trung bảy ngày">
          {sampleWeekSummary.days.map((day) => {
            const height = day.minutes === 0 ? 4 : Math.max(8, Math.round((day.minutes / maxMinutes) * 72));
            return (
              <View
                accessibilityLabel={`${day.label}: ${day.minutes} phút`}
                key={day.label}
                style={styles.chartColumn}
              >
                <View style={styles.chartTrack}>
                  <View
                    style={[
                      styles.chartBar,
                      {
                        height,
                        backgroundColor: day.minutes > 0 ? colors.primary : colors.border,
                        opacity: day.minutes > 0 ? 1 : 0.7,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.chartLabel}>{day.label}</Text>
              </View>
            );
          })}
        </View>
      </LinearGradient>

      {groups.map((group) => (
        <View key={group.label} style={styles.group}>
          <View style={styles.groupHeader}>
            <Text style={styles.groupLabel}>{group.label}</Text>
            <View style={styles.groupRule} />
            <Text style={styles.groupMeta}>{group.sessions.length} phiên</Text>
          </View>

          {group.sessions.map((session) => (
            <Card key={session.id} padding="md" style={styles.sessionCard}>
              <ProgressRing
                accessibilityLabel={`Điểm ${session.score} trên 100`}
                progress={session.score / 100}
                size={56}
                stroke={5}
                tone={scoreTone(session.score)}
                trackColor={colors.surfaceMuted}
              >
                <Text style={styles.score}>{session.score}</Text>
              </ProgressRing>

              <View style={styles.sessionCopy}>
                <Text numberOfLines={2} style={styles.sessionTitle}>
                  {session.title}
                </Text>
                <View style={styles.sessionBottom}>
                  <View style={styles.sessionMeta}>
                    <Ionicons color={colors.muted} name="time-outline" size={13} />
                    <Text style={styles.metaText}>{session.time}</Text>
                    <View style={styles.metaDot} />
                    <Text style={styles.metaText}>{session.minutes} phút</Text>
                  </View>
                  <Pill label={session.status} tone={statusTone(session.status)} />
                </View>
              </View>
            </Card>
          ))}
        </View>
      ))}

      <Text style={styles.footnote}>
        Các phiên trên là dữ liệu minh hoạ để bạn hình dung nhật ký tập trung.
      </Text>
    </Screen>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  weekHero: {
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
    overflow: 'hidden',
    ...shadows.card,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroCopy: {
    flex: 1,
    gap: 2,
  },
  heroEyebrow: {
    ...text.caption,
    color: colors.primary,
  },
  heroTitle: {
    ...text.h2,
    color: colors.text,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xxs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: 'rgba(46, 90, 67, 0.12)',
  },
  chartColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  chartTrack: {
    height: 72,
    width: 18,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 253, 248, 0.55)',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  chartBar: {
    width: '100%',
    borderRadius: radius.pill,
  },
  chartLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 10,
    lineHeight: 14,
  },
  group: {
    gap: spacing.xs,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  groupLabel: {
    ...text.caption,
    color: colors.primary,
  },
  groupRule: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  groupMeta: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 14,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  score: {
    color: colors.text,
    fontFamily: fonts.extrabold,
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  sessionCopy: {
    flex: 1,
    gap: 6,
    minWidth: 0,
  },
  sessionTitle: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 21,
  },
  sessionBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  sessionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  metaText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    marginHorizontal: 1,
  },
  footnote: {
    ...text.small,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },
});
