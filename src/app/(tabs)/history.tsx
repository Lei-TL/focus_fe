import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Pill, type PillTone } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { useAuth } from '@/context/auth-context';
import type { SessionHistoryItem, WeeklyStats } from '@/core/api/types';
import { isSessionError } from '@/services/session-error';
import { formatSessionMoment } from '@/services/session-format';
import { getWeeklyStats, listSessionHistory } from '@/services/session-history-service';
import { formatSessionStatus } from '@/services/session-time';
import { workItemTypeLabel } from '@/services/work-item-options';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, radius, spacing, text, type AppColors } from '@/theme/tokens';

const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

function parseIsoDate(isoDate: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function formatUtcIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function currentWeekStart(timeZone?: string): string {
  const now = new Date();
  let todayIso: string;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      ...(timeZone ? { timeZone } : {}),
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    todayIso = y && m && d ? `${y}-${m}-${d}` : formatUtcIsoDate(now);
  } catch {
    todayIso = formatUtcIsoDate(now);
  }
  const date = parseIsoDate(todayIso) ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = date.getUTCDay();
  const offsetToMonday = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + offsetToMonday);
  return formatUtcIsoDate(date);
}

function shiftDays(isoDate: string, delta: number): string {
  const date = parseIsoDate(isoDate);
  if (!date) return isoDate;
  date.setUTCDate(date.getUTCDate() + delta);
  return formatUtcIsoDate(date);
}

function formatWeekRange(weekStart: string): string {
  const start = parseIsoDate(weekStart);
  if (!start) return weekStart;
  const end = new Date(start.getTime());
  end.setUTCDate(end.getUTCDate() + 6);
  const sd = String(start.getUTCDate()).padStart(2, '0');
  const sm = String(start.getUTCMonth() + 1).padStart(2, '0');
  const sy = start.getUTCFullYear();
  const ed = String(end.getUTCDate()).padStart(2, '0');
  const em = String(end.getUTCMonth() + 1).padStart(2, '0');
  const ey = end.getUTCFullYear();
  if (sy === ey && sm === em) return `${sd}–${ed}/${em}/${ey}`;
  if (sy === ey) return `${sd}/${sm}–${ed}/${em}/${ey}`;
  return `${sd}/${sm}/${sy}–${ed}/${em}/${ey}`;
}

function formatMinutesLabel(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return 'Chưa đủ dữ liệu';
  if (seconds <= 0) return '0 phút';
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} phút`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m === 0 ? `${h}g` : `${h}g ${m}p`;
}

function formatDayGroupLabel(localDate: string | null): string {
  if (!localDate) return 'Chưa rõ ngày';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : localDate;
}

function statusTone(status: SessionHistoryItem['status']): PillTone {
  switch (status) {
    case 'Completed':
      return 'moss';
    case 'Cancelled':
      return 'danger';
    default:
      return 'muted';
  }
}

function groupSessions(sessions: SessionHistoryItem[]) {
  const groups: { label: string; sessions: SessionHistoryItem[] }[] = [];
  for (const session of sessions) {
    const label = formatDayGroupLabel(session.scoringLocalDate);
    const existing = groups.find((group) => group.label === label);
    if (existing) {
      existing.sessions.push(session);
    } else {
      groups.push({ label, sessions: [session] });
    }
  }
  return groups;
}

type WeeklyState = {
  userId: string;
  weekStart: string;
  loading: boolean;
  data: WeeklyStats | null;
  error: string | null;
};

type HistoryState = {
  userId: string;
  filterKey: string;
  loading: boolean;
  loadingMore: boolean;
  items: SessionHistoryItem[];
  nextCursor: string | null;
  error: string | null;
};

export default function HistoryScreen() {
  const router = useRouter();
  const { profile, status } = useAuth();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const userId = status === 'signedIn' ? profile?.id ?? '' : '';
  const [weekStart, setWeekStart] = useState(() => currentWeekStart(profile?.timeZoneId));
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);
  const historyFrom = selectedDayDate ?? weekStart;
  const historyTo = selectedDayDate ?? shiftDays(weekStart, 6);
  const historyFilterKey = `${historyFrom}:${historyTo}`;

  const [weekly, setWeekly] = useState<WeeklyState>(() => ({
    userId,
    weekStart,
    loading: Boolean(userId),
    data: null,
    error: null,
  }));
  const [history, setHistory] = useState<HistoryState>(() => ({
    userId,
    filterKey: historyFilterKey,
    loading: Boolean(userId),
    loadingMore: false,
    items: [],
    nextCursor: null,
    error: null,
  }));
  const loadingMoreRef = useRef(false);

  const loadWeekly = useCallback(
    (signal?: AbortSignal) => {
      if (!userId) return;
      setWeekly((prev) => ({
        userId,
        weekStart,
        loading: true,
        data: prev.userId === userId && prev.weekStart === weekStart ? prev.data : null,
        error: null,
      }));
      getWeeklyStats(weekStart, signal)
        .then((data) => {
          if (!signal?.aborted) {
            setWeekly({ userId, weekStart, loading: false, data, error: null });
          }
        })
        .catch((err: unknown) => {
          if (!signal?.aborted) {
            const message = isSessionError(err) ? err.message : 'Không tải được thống kê tuần.';
            setWeekly({ userId, weekStart, loading: false, data: null, error: message });
          }
        });
    },
    [userId, weekStart]
  );

  const loadHistory = useCallback(
    (signal?: AbortSignal) => {
      if (!userId) return;
      loadingMoreRef.current = false;
      setHistory((prev) => ({
        userId,
        filterKey: historyFilterKey,
        loading: true,
        loadingMore: false,
        items: prev.userId === userId && prev.filterKey === historyFilterKey ? prev.items : [],
        nextCursor: prev.userId === userId && prev.filterKey === historyFilterKey ? prev.nextCursor : null,
        error: null,
      }));
      listSessionHistory({ from: historyFrom, to: historyTo, pageSize: 20 }, signal)
        .then((page) => {
          if (!signal?.aborted) {
            setHistory({
              userId,
              filterKey: historyFilterKey,
              loading: false,
              loadingMore: false,
              items: page.items,
              nextCursor: page.nextCursor ?? null,
              error: null,
            });
          }
        })
        .catch((err: unknown) => {
          if (!signal?.aborted) {
            const message = isSessionError(err) ? err.message : 'Không tải được lịch sử phiên.';
            setHistory((prev) => ({
              ...prev,
              userId,
              filterKey: historyFilterKey,
              loading: false,
              loadingMore: false,
              error: message,
            }));
          }
        });
    },
    [historyFilterKey, historyFrom, historyTo, userId]
  );

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      const controller = new AbortController();
      loadWeekly(controller.signal);
      return () => controller.abort();
    }, [userId, loadWeekly])
  );

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      const controller = new AbortController();
      loadHistory(controller.signal);
      return () => controller.abort();
    }, [userId, loadHistory])
  );

  const loadMore = useCallback(() => {
    const cursor =
      history.userId === userId && history.filterKey === historyFilterKey ? history.nextCursor : null;
    if (!userId || !cursor || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setHistory((prev) => ({ ...prev, loadingMore: true, error: null }));
    listSessionHistory({ from: historyFrom, to: historyTo, pageSize: 20, cursor })
      .then((page) => {
        setHistory((prev) => {
          if (prev.userId !== userId || prev.filterKey !== historyFilterKey) return prev;
          return {
            ...prev,
            loadingMore: false,
            items: [...prev.items, ...page.items],
            nextCursor: page.nextCursor ?? null,
          };
        });
      })
      .catch((err: unknown) => {
        const message = isSessionError(err) ? err.message : 'Không tải thêm được phiên.';
        setHistory((prev) =>
          prev.userId === userId && prev.filterKey === historyFilterKey
            ? { ...prev, loadingMore: false, error: message }
            : prev
        );
      })
      .finally(() => {
        loadingMoreRef.current = false;
      });
  }, [history.filterKey, history.nextCursor, history.userId, historyFilterKey, historyFrom, historyTo, userId]);

  const activeWeekly = weekly.userId === userId && weekly.weekStart === weekStart ? weekly : null;
  const activeHistory =
    history.userId === userId && history.filterKey === historyFilterKey ? history : null;
  const stats = activeWeekly?.data ?? null;
  const selectedDay = stats && selectedDayDate ? stats.days.find((d) => d.date === selectedDayDate) ?? null : null;
  const maxDaySeconds = stats
    ? Math.max(...stats.days.map((d) => (typeof d.creditedSeconds === 'number' ? d.creditedSeconds : 0)), 1)
    : 1;
  const groups = groupSessions(activeHistory?.items ?? []);

  return (
    <Screen subtitle="Nhịp tập trung trong tuần của bạn." title="Thống kê">
      <View style={styles.weekCard}>
        <View style={styles.weekNav}>
          <Pressable
            accessibilityLabel="Tuần trước"
            accessibilityRole="button"
            onPress={() => {
              setSelectedDayDate(null);
              setWeekStart((w) => shiftDays(w, -7));
            }}
            style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}
          >
            <Ionicons color={colors.text} name="chevron-back" size={20} />
          </Pressable>
          <Text style={styles.weekTitle} testID="stats-week-range">
            {formatWeekRange(weekStart)}
          </Text>
          <Pressable
            accessibilityLabel="Tuần sau"
            accessibilityRole="button"
            onPress={() => {
              setSelectedDayDate(null);
              setWeekStart((w) => shiftDays(w, 7));
            }}
            style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}
          >
            <Ionicons color={colors.text} name="chevron-forward" size={20} />
          </Pressable>
        </View>

        {activeWeekly?.loading && !stats ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={colors.primary} testID="stats-loading" />
            <Text style={styles.mutedText}>Đang tải thống kê tuần…</Text>
          </View>
        ) : activeWeekly?.error && !stats ? (
          <View style={styles.stateBox}>
            <Text accessibilityRole="alert" style={[styles.errorText, { color: colors.danger }]}>
              {activeWeekly.error}
            </Text>
            <Button
              label="Thử lại"
              onPress={() => loadWeekly()}
              testID="stats-retry"
              variant="secondary"
            />
          </View>
        ) : stats ? (
          <>
            <View style={styles.summaryRow}>
              <Text style={styles.totalValue} testID="stats-weekly-total">
                {formatMinutesLabel(stats.creditedSeconds)}
              </Text>
              <Text style={styles.totalLabel}>
                {selectedDay
                  ? `${formatDayGroupLabel(selectedDay.date)} · ${formatMinutesLabel(selectedDay.creditedSeconds)}`
                  : 'Được tính trong tuần'}
              </Text>
            </View>

            <View style={styles.chart} accessibilityLabel="Biểu đồ phút tập trung bảy ngày">
              {stats.days.map((day, idx) => {
                const secs = typeof day.creditedSeconds === 'number' && Number.isFinite(day.creditedSeconds)
                  ? day.creditedSeconds
                  : 0;
                const isPeak = secs > 0 && secs === maxDaySeconds;
                const isSelected = selectedDay?.date === day.date;
                const height = secs <= 0 ? 4 : Math.max(8, Math.round((secs / maxDaySeconds) * 72));
                const dayLabel = DAY_LABELS[idx] ?? day.date.slice(8);
                return (
                  <Pressable
                    accessibilityLabel={`${day.date}: ${formatMinutesLabel(day.creditedSeconds)}`}
                    accessibilityRole="button"
                    key={day.date}
                    onPress={() => setSelectedDayDate((cur) => (cur === day.date ? null : day.date))}
                    style={styles.chartColumn}
                  >
                    <View style={styles.chartTrack}>
                      <View
                        style={[
                          styles.chartBar,
                          {
                            height,
                            backgroundColor:
                              isSelected || isPeak
                                ? colors.warm
                                : secs <= 0
                                  ? colors.hairline
                                  : colors.primary,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.chartLabel, (isSelected || isPeak) && { color: colors.warmText }]}>
                      {dayLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {stats.byTaskType.length > 0 ? (
              <View style={styles.breakdown}>
                <Text style={styles.breakdownTitle}>Theo loại việc</Text>
                {stats.byTaskType.map((entry) => (
                  <View key={entry.taskType ?? 'unknown'} style={styles.breakdownRow}>
                    <Text style={styles.breakdownName}>
                      {entry.taskType ? workItemTypeLabel(entry.taskType) : 'Chưa phân loại'}
                    </Text>
                    <Text style={styles.breakdownValue}>
                      {formatMinutesLabel(entry.creditedSeconds)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {stats.byProject.length > 0 ? (
              <View style={styles.breakdown}>
                <Text style={styles.breakdownTitle}>Theo dự án</Text>
                {stats.byProject.map((entry) => (
                  <View key={entry.projectName ?? 'none'} style={styles.breakdownRow}>
                    <Text style={styles.breakdownName}>
                      {entry.projectName ?? 'Chưa gắn dự án'}
                    </Text>
                    <Text style={styles.breakdownValue}>
                      {formatMinutesLabel(entry.creditedSeconds)}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            {stats.partial || stats.unknownDateCount > 0 ? (
              <Text style={styles.partialNote}>
                {stats.partial ? 'Một phần dữ liệu tuần chưa đầy đủ. ' : ''}
                {stats.unknownDateCount > 0
                  ? `${stats.unknownDateCount} phiên chưa xác định được ngày chấm.`
                  : ''}
              </Text>
            ) : null}
          </>
        ) : null}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          {selectedDayDate ? `Phiên ngày ${formatDayGroupLabel(selectedDayDate)}` : 'Phiên trong tuần'}
        </Text>
        {selectedDayDate ? (
          <PressableScale
            accessibilityLabel="Xem cả tuần"
            accessibilityRole="button"
            onPress={() => setSelectedDayDate(null)}
            scaleTo={0.96}
            testID="history-clear-day"
          >
            <Text style={[styles.clearDayText, { color: colors.primary }]}>Xem cả tuần</Text>
          </PressableScale>
        ) : null}
      </View>

      {activeHistory?.loading && groups.length === 0 ? (
        <View style={styles.stateBox}>
          <ActivityIndicator color={colors.primary} testID="history-loading" />
          <Text style={styles.mutedText}>Đang tải lịch sử phiên…</Text>
        </View>
      ) : activeHistory?.error && groups.length === 0 ? (
        <View style={styles.stateBox}>
          <Text accessibilityRole="alert" style={[styles.errorText, { color: colors.danger }]}>
            {activeHistory.error}
          </Text>
          <Button
            label="Thử lại"
            onPress={() => loadHistory()}
            testID="history-retry"
            variant="secondary"
          />
        </View>
      ) : groups.length === 0 ? (
        <Text style={styles.emptyText} testID="history-empty">
          {selectedDayDate ? 'Chưa có phiên nào trong ngày này' : 'Chưa có phiên nào trong tuần này'}
        </Text>
      ) : (
        groups.map((group) => (
          <View key={group.label} style={styles.group}>
            <View style={styles.groupHeader}>
              <Text style={styles.groupLabel}>{group.label}</Text>
              <Text style={styles.groupMeta}>{group.sessions.length} phiên</Text>
            </View>

            {group.sessions.map((session) => {
              const moment = formatSessionMoment(session.serverStartTime, profile?.timeZoneId);
              const startTime = moment ? moment.text.split(' ')[1] ?? moment.text : '--:--';
              const creditedBadge =
                typeof session.creditedSeconds === 'number' && Number.isFinite(session.creditedSeconds)
                  ? `${Math.round(session.creditedSeconds / 60)}p`
                  : '—';
              const grossMinutes = Math.round(session.grossSeconds / 60);

              return (
                <PressableScale
                  key={session.sessionId}
                  accessibilityLabel={`Mở chi tiết phiên ${session.workItemTitleAtScoring ?? 'Không rõ tên'}`}
                  onPress={() =>
                    router.push({ pathname: '/session/[id]', params: { id: session.sessionId } })
                  }
                  scaleTo={0.985}
                  style={styles.sessionRow}
                  testID={`history-session-${session.sessionId}`}
                >
                  <View
                    style={[
                      styles.scoreBadge,
                      {
                        borderColor: session.status === 'Completed' ? colors.warmBorder : colors.border,
                        backgroundColor: session.status === 'Completed' ? colors.warmSoft : colors.surface,
                      },
                    ]}
                  >
                    <Text style={styles.score}>{creditedBadge}</Text>
                  </View>

                  <View style={styles.sessionCopy}>
                    <Text numberOfLines={2} style={styles.sessionTitle}>
                      {session.workItemTitleAtScoring ?? 'Công việc không rõ tên'}
                    </Text>
                    <View style={styles.sessionBottom}>
                      <View style={styles.sessionMeta}>
                        <Ionicons color={colors.muted} name="time-outline" size={13} />
                        <Text style={styles.metaText}>{startTime}</Text>
                        <View style={styles.metaDot} />
                        <Text style={styles.metaText}>{grossMinutes} phút</Text>
                        {session.projectNameAtScoring ? (
                          <>
                            <View style={styles.metaDot} />
                            <Text numberOfLines={1} style={styles.metaText}>
                              {session.projectNameAtScoring}
                            </Text>
                          </>
                        ) : null}
                      </View>
                      <Pill
                        label={formatSessionStatus(session.status)}
                        tone={statusTone(session.status)}
                      />
                    </View>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        ))
      )}

      {activeHistory?.nextCursor ? (
        <Button
          label="Tải thêm"
          loading={activeHistory.loadingMore}
          onPress={loadMore}
          testID="history-load-more"
          variant="secondary"
        />
      ) : null}
    </Screen>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    weekCard: {
      padding: spacing.lg,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.hairline,
      backgroundColor: colors.surface,
      gap: spacing.md,
    },
    weekNav: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    navBtn: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.6 },
    weekTitle: {
      ...text.h3,
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    summaryRow: {
      gap: 2,
    },
    totalValue: {
      fontFamily: fonts.bold,
      fontSize: 28,
      lineHeight: 34,
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    totalLabel: {
      ...text.small,
      color: colors.muted,
    },
    chart: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: spacing.xxs,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.hairline,
    },
    chartColumn: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
    },
    chartTrack: {
      height: 72,
      width: 14,
      borderRadius: radius.pill,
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
      fontSize: 11,
      lineHeight: 14,
    },
    breakdown: {
      gap: 6,
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.hairline,
    },
    breakdownTitle: {
      fontFamily: fonts.medium,
      fontSize: 12,
      lineHeight: 16,
      color: colors.muted,
    },
    breakdownRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    breakdownName: {
      ...text.smallMedium,
      color: colors.text,
      flex: 1,
    },
    breakdownValue: {
      fontFamily: fonts.semibold,
      fontSize: 13,
      lineHeight: 18,
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    partialNote: {
      ...text.small,
      color: colors.muted,
      fontSize: 12,
      lineHeight: 17,
    },
    sectionHeader: {
      marginTop: spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    sectionTitle: {
      ...text.h3,
      color: colors.text,
      flex: 1,
    },
    clearDayText: {
      fontFamily: fonts.medium,
      fontSize: 13,
      lineHeight: 18,
    },
    stateBox: {
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.lg,
    },
    mutedText: {
      ...text.small,
      color: colors.muted,
    },
    errorText: {
      fontFamily: fonts.medium,
      fontSize: 13,
      lineHeight: 18,
      textAlign: 'center',
    },
    emptyText: {
      ...text.body,
      color: colors.muted,
      textAlign: 'center',
      paddingVertical: spacing.xl,
    },
    group: {
      gap: 0,
    },
    groupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.xs,
      paddingBottom: spacing.xs,
    },
    groupLabel: {
      fontFamily: fonts.medium,
      fontSize: 13,
      lineHeight: 18,
      color: colors.muted,
    },
    groupMeta: {
      color: colors.muted,
      fontFamily: fonts.regular,
      fontSize: 12,
      lineHeight: 16,
    },
    sessionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.hairline,
    },
    scoreBadge: {
      width: 46,
      height: 44,
      borderRadius: radius.md,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    score: {
      color: colors.text,
      fontFamily: fonts.bold,
      fontSize: 13,
      lineHeight: 18,
      fontVariant: ['tabular-nums'],
    },
    sessionCopy: {
      flex: 1,
      gap: 5,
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
  });
