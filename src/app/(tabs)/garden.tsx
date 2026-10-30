import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { IconBadge, type IconBadgeTone } from '@/components/ui/IconBadge';
import { SampleBadge } from '@/components/ui/SampleBadge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { StatTile } from '@/components/ui/StatTile';
import { TreeIllustration } from '@/components/ui/TreeIllustration';
import {
  sampleGardenAchievements,
  sampleGardenDays,
  sampleGardenStats,
  type GardenDay,
} from '@/data/sample-garden';
import { colors, fonts, gradients, radius, shadows, spacing, text } from '@/theme/tokens';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function chunkWeek(days: GardenDay[]): GardenDay[][] {
  const rows: GardenDay[][] = [];
  for (let index = 0; index < days.length; index += 7) {
    rows.push(days.slice(index, index + 7));
  }
  return rows;
}

export default function GardenScreen() {
  const weeks = chunkWeek(sampleGardenDays);

  return (
    <Screen
      eyebrow="Khu vườn"
      subtitle="Mỗi phiên hoàn thành là một chiếc lá mới trong khu vườn của bạn."
      title="Vườn cây"
    >
      <LinearGradient
        colors={gradients.garden}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.hero}
      >
        <View style={styles.heroTop}>
          <View style={styles.monthBadge}>
            <Ionicons color={colors.primary} name="calendar-outline" size={13} />
            <Text style={styles.monthBadgeText}>Tháng 10 · 2026</Text>
          </View>
          <View style={styles.streakBadge}>
            <Ionicons color={colors.accentText} name="flame-outline" size={13} />
            <Text style={styles.streakBadgeText}>{sampleGardenStats.streakDays} ngày liên tiếp</Text>
          </View>
        </View>

        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>Khu vườn của bạn</Text>
          <Text style={styles.heroText}>
            Một tháng kiên trì, từng chiếc lá nhỏ đang lớn lên mỗi ngày.
          </Text>
          <SampleBadge />
        </View>

        <TreeIllustration style={styles.heroArt} />
      </LinearGradient>

      <View style={styles.statsRow}>
        <StatTile
          icon="leaf-outline"
          label="phiên đã hoàn thành"
          value={String(sampleGardenStats.sessions)}
        />
        <StatTile
          icon="sparkles-outline"
          label="điểm chăm sóc trung bình"
          value={String(sampleGardenStats.averageScore)}
        />
        <StatTile
          icon="flame-outline"
          label="ngày tập trung liên tiếp"
          value={String(sampleGardenStats.streakDays)}
        />
      </View>

      <Card padding="lg" style={styles.monthCard}>
        <SectionHeader
          subtitle="Mỗi chấm lá là một ngày bạn đã dành thời gian cho sự tập trung."
          title="Nhịp tháng này"
        />

        <View style={styles.weekdayRow}>
          {WEEKDAYS.map((label) => (
            <Text key={label} style={styles.weekday}>
              {label}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {weeks.map((week, weekIndex) => (
            <View key={`week-${weekIndex}`} style={styles.weekRow}>
              {week.map((day, dayIndex) =>
                day.day === null ? (
                  <View key={`blank-${weekIndex}-${dayIndex}`} style={styles.dayCell} />
                ) : (
                  <View
                    accessibilityLabel={`Ngày ${day.day} tháng 10, mức ${day.level} trên 3`}
                    key={`day-${day.day}`}
                    style={[
                      styles.dayCell,
                      day.level > 0 ? styles.dayCellActive : null,
                      day.level === 3 ? styles.dayCellPeak : null,
                    ]}
                  >
                    <Text
                      style={[styles.dayNumber, day.level > 0 ? styles.dayNumberActive : null]}
                    >
                      {day.day}
                    </Text>
                    <View style={styles.dotRow}>
                      {Array.from({ length: day.level }, (_, dotIndex) => (
                        <View key={dotIndex} style={styles.leafDot} />
                      ))}
                    </View>
                  </View>
                )
              )}
            </View>
          ))}
        </View>

        <View style={styles.legend}>
          <Text style={styles.legendText}>Ít</Text>
          <View style={styles.legendDots}>
            <View style={[styles.legendDot, styles.legendDotLow]} />
            <View style={[styles.legendDot, styles.legendDotMid]} />
            <View style={[styles.legendDot, styles.legendDotHigh]} />
          </View>
          <Text style={styles.legendText}>Nhiều</Text>
        </View>
      </Card>

      <Card padding="lg" style={styles.achievementCard}>
        <SectionHeader
          subtitle="Những dấu mốc nhỏ bạn đã đi qua."
          title="Thành tích"
        />
        {sampleGardenAchievements.map((achievement) => (
          <View key={achievement.id} style={styles.achievementRow}>
            <IconBadge
              iconSize={18}
              name={achievement.icon}
              size={42}
              tone={achievement.tone as IconBadgeTone}
            />
            <View style={styles.achievementCopy}>
              <Text style={styles.achievementTitle}>{achievement.title}</Text>
              <Text style={styles.achievementText}>{achievement.description}</Text>
            </View>
            <Ionicons color={colors.primary} name="checkmark-circle" size={20} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    minHeight: 252,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(126, 155, 106, 0.24)',
    overflow: 'hidden',
    ...shadows.card,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    zIndex: 1,
  },
  monthBadge: {
    minHeight: 28,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 253, 248, 0.7)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  monthBadgeText: {
    color: colors.primaryDeep,
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 16,
  },
  streakBadge: {
    minHeight: 28,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  streakBadgeText: {
    color: colors.accentText,
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 16,
  },
  heroCopy: {
    gap: spacing.xxs,
    marginTop: spacing.md,
    maxWidth: '66%',
    zIndex: 1,
  },
  heroTitle: {
    ...text.h2,
    color: colors.primaryDeep,
  },
  heroText: {
    ...text.small,
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  heroArt: {
    position: 'absolute',
    right: -18,
    bottom: -8,
    width: 240,
    height: 190,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  monthCard: {
    gap: spacing.sm,
  },
  weekdayRow: {
    flexDirection: 'row',
    paddingTop: spacing.xs,
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
    color: colors.muted,
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
  },
  grid: {
    gap: 6,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayCell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dayCellActive: {
    backgroundColor: colors.skySoft,
    borderColor: 'rgba(126, 155, 106, 0.18)',
  },
  dayCellPeak: {
    backgroundColor: colors.primarySoft,
    borderColor: 'rgba(46, 90, 67, 0.18)',
  },
  dayNumber: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 14,
  },
  dayNumberActive: {
    color: colors.primaryDeep,
    fontFamily: fonts.bold,
  },
  dotRow: {
    flexDirection: 'row',
    gap: 1.5,
    minHeight: 4,
  },
  leafDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: radius.pill,
    backgroundColor: colors.moss,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.xs,
    paddingTop: spacing.xxs,
  },
  legendText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 14,
  },
  legendDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
  },
  legendDotLow: {
    backgroundColor: colors.sky,
  },
  legendDotMid: {
    backgroundColor: colors.moss,
  },
  legendDotHigh: {
    backgroundColor: colors.primary,
  },
  achievementCard: {
    gap: spacing.sm,
  },
  achievementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  achievementCopy: {
    flex: 1,
    gap: 1,
  },
  achievementTitle: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  achievementText: {
    ...text.small,
    fontSize: 12,
    lineHeight: 17,
  },
});
