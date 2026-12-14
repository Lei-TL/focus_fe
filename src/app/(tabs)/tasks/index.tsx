import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WelcomeScene } from '@/components/auth/WelcomeScene';
import { ScreenBackground } from '@/components/layout/Screen';
import { Avatar } from '@/components/ui/Avatar';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { IconBadge } from '@/components/ui/IconBadge';
import { PressableScale } from '@/components/ui/PressableScale';
import { WorkItemCard } from '@/components/work-items/WorkItemCard';
import { workItemTypeIcon } from '@/components/work-items/work-item-visuals';
import { useAuth } from '@/context/auth-context';
import { useDisplayPreferences } from '@/context/display-preferences';
import { useOptionalSession } from '@/context/session-context';
import type { WorkItemDetail } from '@/core/api/types';
import { useWorkItems } from '@/hooks/use-work-items';
import { isSessionError } from '@/services/session-error';
import { clampSessionMinutes, minutesToPlannedSeconds } from '@/services/session-time';
import { formatDeadline } from '@/services/work-item-format';
import {
  workItemStatusLabel,
  workItemStatusOptions,
  workItemTypeLabel,
  workItemTypeOptions,
} from '@/services/work-item-options';
import {
  fonts,
  layout,
  radius,
  shadows,
  spacing,
  text,
} from '@/theme/tokens';
import { useAppTheme } from '@/theme/theme-context';

function workspaceMood(isDark: boolean, timeZoneId?: string | null): string {
  if (isDark) return 'Đêm yên tĩnh để tập trung';
  let hour = new Date().getHours();
  if (timeZoneId) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timeZoneId,
        hour: '2-digit',
        hour12: false,
      }).formatToParts(new Date());
      const raw = parts.find((p) => p.type === 'hour')?.value;
      const parsed = raw ? Number(raw) : NaN;
      if (Number.isFinite(parsed)) hour = parsed % 24;
    } catch {
      // Fall back to device clock hour.
    }
  }
  if (hour < 12) return 'Buổi sáng nhẹ nhàng';
  return 'Ngày gọn gàng để tập trung';
}

type ActiveFilterPillProps = {
  label: string;
  onRemove: () => void;
  testID: string;
};

function ActiveFilterPill({ label, onRemove, testID }: ActiveFilterPillProps) {
  const { colors } = useAppTheme();
  return (
    <PressableScale
      accessibilityLabel={`Bỏ lọc ${label}`}
      onPress={onRemove}
      scaleTo={0.96}
      style={[styles.activePill, { backgroundColor: colors.primarySoft }]}
      testID={testID}
    >
      <Text style={[styles.activePillLabel, { color: colors.primaryDeep }]}>{label}</Text>
      <Ionicons color={colors.primary} name="close" size={14} />
    </PressableScale>
  );
}

export default function TasksScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const { durationMinutes } = useDisplayPreferences();
  const session = useOptionalSession();
  const { colors, isDark } = useAppTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const {
    items,
    totalCount,
    filters,
    setFilters,
    loading,
    refreshing,
    loadingMore,
    error,
    hasMore,
    reload,
    refresh,
    loadMore,
  } = useWorkItems();
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [quickStarting, setQuickStarting] = useState(false);
  const [quickStartError, setQuickStartError] = useState<string | null>(null);
  const quickStartRef = useRef(false);

  const activeFilterCount = (filters.status ? 1 : 0) + (filters.type ? 1 : 0);
  const firstWork = !loading && !error && items.length === 0 && activeFilterCount === 0;
  const minutes = durationMinutes ?? clampSessionMinutes(profile?.defaultSessionMinutes);
  const resumeItem = activeFilterCount === 0 ? items.find((item) => item.status === 'Open') ?? null : null;
  const listItems = resumeItem ? items.filter((item) => item.id !== resumeItem.id) : items;
  // Reserve room for the prompt and create action on short screens.
  const sceneHeight = Math.max(120, Math.min(layout.maxContentWidth, width * 1.08, height - 408 * fontScale));
  const filterTriggerLabel =
    activeFilterCount > 0 ? `Bộ lọc · ${activeFilterCount}` : 'Bộ lọc';

  const quickStart = useCallback(
    async (item: WorkItemDetail) => {
      if (quickStartRef.current) return;
      if (!session || session.state.kind === 'active') {
        router.navigate('/(tabs)/focus');
        return;
      }
      quickStartRef.current = true;
      setQuickStarting(true);
      setQuickStartError(null);
      try {
        await session.start({
          workItemId: item.id,
          workItemTitle: item.title,
          plannedSeconds: minutesToPlannedSeconds(minutes),
        });
        router.navigate('/(tabs)/focus');
      } catch (startErr) {
        setQuickStartError(
          isSessionError(startErr) ? startErr.message : 'Không thể bắt đầu ngay. Vui lòng thử lại.'
        );
      } finally {
        quickStartRef.current = false;
        setQuickStarting(false);
      }
    },
    [minutes, router, session]
  );

  const firstFocusRef = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocusRef.current) {
        firstFocusRef.current = false;
        return;
      }
      refresh();
    }, [refresh])
  );

  const openItem = useCallback(
    (item: WorkItemDetail) => {
      router.push({ pathname: '/tasks/[id]', params: { id: item.id } });
    },
    [router]
  );

  const header = (
    <View style={styles.headerBlock}>
      <View style={styles.titleRow}>
        <View style={styles.titleBlock}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Công việc</Text>
          <Text style={[styles.mood, { color: colors.muted }]}>{workspaceMood(isDark, profile?.timeZoneId)}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hồ sơ"
          onPress={() => router.push('/profile')}
          testID="tasks-profile"
        >
          <Avatar name={profile?.displayName ?? 'Focus'} size={44} />
        </Pressable>
      </View>
      {firstWork ? (
        <View testID="tasks-welcome-scene" style={[styles.scene, { height: sceneHeight }]}>
          <WelcomeScene />
        </View>
      ) : null}
      {resumeItem ? (
        <View style={[styles.resumeCard, { backgroundColor: colors.surface, borderColor: colors.warmBorder }]}>
          <PressableScale
            accessibilityLabel={`Mở công việc ${resumeItem.title}`}
            onPress={() => openItem(resumeItem)}
            scaleTo={0.99}
            style={styles.resumeBody}
            testID={`work-item-${resumeItem.id}`}
          >
            <View style={styles.resumeMetaRow}>
              <View style={[styles.resumeDot, { backgroundColor: colors.warm }]} />
              <Text style={[styles.resumeType, { color: colors.primary }]}>
                {workItemTypeLabel(resumeItem.type)} · {resumeItem.complexity}
              </Text>
              <Text style={[styles.resumeStatus, { color: colors.muted }]}>
                {workItemStatusLabel(resumeItem.status)}
              </Text>
            </View>
            <Text numberOfLines={2} style={[text.h2, { color: colors.text }]}>
              {resumeItem.title}
            </Text>
            {resumeItem.devContext?.projectName || resumeItem.devContext?.issueKey || resumeItem.devContext?.branchName ? (
              <View style={styles.devContextRow}>
                {resumeItem.devContext.projectName ? (
                  <Text style={[styles.devTag, { color: colors.warmText }]}>
                    {resumeItem.devContext.projectName}
                  </Text>
                ) : null}
                {resumeItem.devContext.issueKey ? (
                  <Text style={[styles.devTag, { color: colors.muted }]}>
                    {resumeItem.devContext.issueKey}
                  </Text>
                ) : null}
                {resumeItem.devContext.branchName ? (
                  <Text numberOfLines={1} style={[styles.devTag, { color: colors.muted }]}>
                    {resumeItem.devContext.branchName}
                  </Text>
                ) : null}
              </View>
            ) : null}
            {resumeItem.devContext?.nextAction ? (
              <Text numberOfLines={2} style={[text.small, { color: colors.muted }]}>
                Tiếp theo: {resumeItem.devContext.nextAction}
              </Text>
            ) : null}
            {resumeItem.deadline ? (
              <View style={styles.resumeDeadlineRow}>
                <Ionicons color={colors.muted} name="calendar-outline" size={13} />
                <Text style={[styles.resumeDeadline, { color: colors.muted }]}>
                  Hạn chót: {formatDeadline(resumeItem.deadline)}
                </Text>
              </View>
            ) : null}
          </PressableScale>
          {session?.state.kind !== 'active' ? (
            <Button
              icon="play-outline"
              label={`Tiếp tục · ${minutes} phút`}
              loading={quickStarting || Boolean(session?.isStarting)}
              onPress={() => void quickStart(resumeItem)}
              testID="workspace-quick-start"
            />
          ) : null}
        </View>
      ) : null}
      {quickStartError ? (
        <Text
          accessibilityRole="alert"
          style={[styles.quickStartError, { color: colors.danger }]}
          testID="tasks-quick-start-error"
        >
          {quickStartError}
        </Text>
      ) : null}
      <View style={styles.listHeader}>
        <Text style={[styles.listTitle, { color: colors.muted }]}>
          {resumeItem
            ? listItems.length > 0
              ? `Các việc khác · ${listItems.length}`
              : 'Danh sách'
            : `Công việc${totalCount > 0 ? ` · ${totalCount}` : ''}`}
        </Text>
        <PressableScale
          accessibilityLabel={
            activeFilterCount > 0
              ? `Bộ lọc, ${activeFilterCount} bộ lọc đang bật`
              : 'Bộ lọc'
          }
          accessibilityState={{ expanded: filterSheetOpen }}
          onPress={() => setFilterSheetOpen(true)}
          scaleTo={0.96}
          style={[
            styles.filterTrigger,
            {
              backgroundColor: activeFilterCount > 0 ? colors.primarySoft : colors.surface,
              borderColor: activeFilterCount > 0 ? colors.primary : colors.border,
            },
          ]}
          testID="tasks-filter-open"
        >
          <Ionicons color={colors.primary} name="options-outline" size={16} />
          <Text style={[styles.filterTriggerText, { color: colors.primary }]}>{filterTriggerLabel}</Text>
        </PressableScale>
      </View>

      {activeFilterCount > 0 ? (
        <View
          accessibilityLabel="Bộ lọc đang áp dụng"
          style={styles.activeFilters}
          testID="tasks-active-filters"
        >
          {filters.status ? (
            <ActiveFilterPill
              label={workItemStatusLabel(filters.status)}
              onRemove={() => setFilters({ ...filters, status: null })}
              testID="tasks-active-filter-status"
            />
          ) : null}
          {filters.type ? (
            <ActiveFilterPill
              label={workItemTypeLabel(filters.type)}
              onRemove={() => setFilters({ ...filters, type: null })}
              testID="tasks-active-filter-type"
            />
          ) : null}
        </View>
      ) : null}

      {error && items.length > 0 ? (
        <View style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}>
          <Ionicons color={colors.danger} name="cloud-offline-outline" size={18} />
          <Text style={[styles.errorBannerText, { color: colors.danger }]}>{error}</Text>
          <Pressable onPress={reload} testID="tasks-retry-banner">
            <Text style={[styles.errorBannerAction, { color: colors.danger }]}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const empty = () => {
    if (resumeItem) return null;
    if (loading) {
      return (
        <View style={styles.state}>
          <ActivityIndicator color={colors.primary} size="large" testID="tasks-loading" />
          <Text style={[styles.stateText, { color: colors.muted }]}>Đang tải công việc…</Text>
        </View>
      );
    }
    if (error) {
      return (
        <View style={styles.state}>
          <IconBadge name="cloud-offline-outline" size={52} tone="accentSoft" />
          <Text style={[styles.stateTitle, { color: colors.text }]}>Chưa tải được danh sách</Text>
          <Text style={[styles.errorText, { color: colors.danger }]} testID="tasks-error">
            {error}
          </Text>
          <Button icon="refresh-outline" label="Thử lại" onPress={reload} testID="tasks-retry" />
        </View>
      );
    }
    if (activeFilterCount) {
      return (
        <View style={styles.state} testID="tasks-empty">
          <Text style={[styles.stateTitle, { color: colors.text }]}>Không có việc nào khớp bộ lọc</Text>
          <Button variant="secondary" label="Xóa bộ lọc" onPress={() => setFilters({ status: null, type: null })} />
        </View>
      );
    }
    return (
      <View style={styles.firstWork} testID="tasks-empty">
        <Text accessibilityRole="header" style={[text.h2, { color: colors.text }]}>
          Bạn muốn tập trung vào việc gì?
        </Text>
        <Text style={[text.body, { color: colors.muted }]}>
          Hoàn thành một phiên hợp lệ để cây mọc chiếc lá đầu tiên.
        </Text>
        <Button
          label="Tạo việc đầu tiên"
          icon="add"
          onPress={() => router.push('/tasks/new')}
          testID="tasks-empty-create"
          style={styles.firstButton}
        />
      </View>
    );
  };

  const footer = () => {
    if (loadingMore) {
      return (
        <View style={styles.footerState}>
          <ActivityIndicator color={colors.primary} testID="tasks-loading-more" />
        </View>
      );
    }
    if (hasMore) {
      return (
        <Button
          label="Tải thêm"
          onPress={loadMore}
          style={styles.loadMore}
          testID="tasks-load-more"
          variant="secondary"
        />
      );
    }
    if (items.length > 0) {
      return (
        <>
          <Text style={[styles.endText, { color: colors.muted }]}>Bạn đã xem hết danh sách.</Text>
          {/* Keeps the last card clear of the floating button, even on short lists. */}
          <View style={styles.fabClearance} />
        </>
      );
    }
    return null;
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScreenBackground />
      <FlatList
        contentContainerStyle={[styles.content, items.length > 0 && styles.withFab]}
        data={listItems}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        ListHeaderComponent={header}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        refreshControl={
          <RefreshControl
            colors={[colors.primary]}
            onRefresh={() => {
              void refresh();
            }}
            refreshing={refreshing}
            tintColor={colors.primary}
          />
        }
        renderItem={({ item }) => (
          <WorkItemCard
            item={item}
            onPress={() => openItem(item)}
            onQuickStart={
              item.status === 'Open' && session?.state.kind !== 'active'
                ? () => void quickStart(item)
                : undefined
            }
            quickStartDisabled={quickStarting || Boolean(session?.isStarting)}
          />
        )}
        showsVerticalScrollIndicator={false}
      />

      {items.length > 0 ? (
        <PressableScale
          accessibilityLabel="Tạo công việc mới"
          onPress={() => router.push('/tasks/new')}
          scaleTo={0.96}
          style={[styles.fab, { backgroundColor: colors.action }]}
          testID="tasks-create"
        >
          <Ionicons color={colors.white} name="add" size={20} />
          <Text style={[styles.fabText, { color: colors.white }]}>Tạo việc</Text>
        </PressableScale>
      ) : null}

      <BottomSheet
        closeLabel="Xong"
        closeTestID="tasks-filter-done"
        onClose={() => setFilterSheetOpen(false)}
        testID="tasks-filter-sheet"
        title="Bộ lọc"
        visible={filterSheetOpen}
      >
        <View style={styles.filterGroup}>
          <Text style={[styles.filterLabel, { color: colors.muted }]}>Trạng thái</Text>
          <View style={styles.chipRow}>
            <Chip
              label="Tất cả"
              onPress={() => setFilters({ ...filters, status: null })}
              selected={filters.status === null}
              testID="filter-status-all"
            />
            {workItemStatusOptions.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                onPress={() => setFilters({ ...filters, status: option.value })}
                selected={filters.status === option.value}
                testID={`filter-status-${option.value}`}
              />
            ))}
          </View>
        </View>

        <View style={styles.filterGroup}>
          <Text style={[styles.filterLabel, { color: colors.muted }]}>Loại việc</Text>
          <View style={styles.chipRow}>
            <Chip
              label="Tất cả"
              onPress={() => setFilters({ ...filters, type: null })}
              selected={filters.type === null}
              testID="filter-type-all"
            />
            {workItemTypeOptions.map((option) => (
              <Chip
                key={option.value}
                icon={workItemTypeIcon(option.value)}
                label={option.label}
                onPress={() => setFilters({ ...filters, type: option.value })}
                selected={filters.type === option.value}
                testID={`filter-type-${option.value}`}
              />
            ))}
          </View>
        </View>

        <Button
          disabled={activeFilterCount === 0}
          label="Xóa tất cả"
          onPress={() => setFilters({ ...filters, status: null, type: null })}
          testID="tasks-filter-clear"
          variant="secondary"
        />
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
  },
  withFab: { paddingBottom: 96 },
  headerBlock: {
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...text.h1,
  },
  mood: {
    ...text.small,
  },
  resumeCard: {
    marginTop: spacing.xs,
    padding: spacing.lg,
    borderRadius: 24,
    borderWidth: 1,
    gap: spacing.md,
  },
  resumeBody: {
    gap: 6,
  },
  resumeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  resumeDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
  },
  resumeType: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  resumeStatus: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  devContextRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  devTag: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 16,
  },
  resumeDeadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resumeDeadline: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  quickStartError: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingBottom: spacing.xs,
  },
  listTitle: {
    ...text.smallMedium,
    flex: 1,
  },
  scene: { marginHorizontal: -layout.screenPadding, marginVertical: spacing.xs },
  firstWork: { gap: spacing.sm },
  firstButton: {
    marginTop: spacing.xs,
  },
  filterTrigger: {
    minHeight: 38,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterTriggerText: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
  activeFilters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingTop: spacing.xxs,
  },
  activePill: {
    minHeight: 44,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activePillLabel: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  filterGroup: {
    gap: 6,
  },
  filterLabel: {
    ...text.caption,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  separator: {
    height: spacing.xs,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  errorBannerText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  errorBannerAction: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
  },
  state: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  stateTitle: {
    ...text.h3,
    textAlign: 'center',
  },
  stateText: {
    ...text.small,
    textAlign: 'center',
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  footerState: {
    paddingVertical: spacing.lg,
  },
  loadMore: {
    marginTop: spacing.md,
  },
  endText: {
    ...text.small,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  fabClearance: {
    height: 56,
  },
  fab: {
    position: 'absolute',
    right: layout.screenPadding,
    bottom: spacing.lg,
    minHeight: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 10,
    ...shadows.floating,
  },
  fabText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 20,
  },
});
