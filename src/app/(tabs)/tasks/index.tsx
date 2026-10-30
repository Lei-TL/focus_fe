import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useRef } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenBackground } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconBadge } from '@/components/ui/IconBadge';
import { PressableScale } from '@/components/ui/PressableScale';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { WorkItemCard } from '@/components/work-items/WorkItemCard';
import { workItemTypeIcon } from '@/components/work-items/work-item-visuals';
import type { WorkItemDetail } from '@/core/api/types';
import { useWorkItems } from '@/hooks/use-work-items';
import {
  workItemStatusOptions,
  workItemTypeOptions,
} from '@/services/work-item-options';
import {
  colors,
  fonts,
  gradients,
  layout,
  radius,
  shadows,
  spacing,
  text,
} from '@/theme/tokens';

export default function TasksScreen() {
  const router = useRouter();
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
      <View style={styles.titleBlock}>
        <Text style={styles.eyebrow}>Không gian của bạn</Text>
        <Text style={styles.title}>Công việc</Text>
        <Text style={styles.subtitle}>
          {totalCount > 0
            ? `${totalCount} việc trong danh sách, sẵn sàng để bắt đầu.`
            : 'Một danh sách trống là một khởi đầu nhẹ nhàng.'}
        </Text>
      </View>

      <LinearGradient
        colors={gradients.hero}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={styles.hero}
      >
        <View style={styles.heroCopy}>
          <Text style={styles.heroEyebrow}>Sắp xếp hôm nay</Text>
          <Text style={styles.heroTitle}>Hôm nay bạn muốn hoàn thành điều gì?</Text>
          <View style={styles.heroPill}>
            <Ionicons color={colors.onDark} name="sparkles-outline" size={13} />
            <Text style={styles.heroPillText}>
              {totalCount > 0 ? `${totalCount} việc trong tầm tay` : 'Bắt đầu từ việc đầu tiên'}
            </Text>
          </View>
        </View>
        <View pointerEvents="none" style={styles.heroArt}>
          <Ionicons color="rgba(244, 239, 227, 0.32)" name="leaf" size={76} />
        </View>
        <View pointerEvents="none" style={styles.heroRing} />
      </LinearGradient>

      <Card padding="md" style={styles.filterCard}>
        <SectionHeader
          subtitle="Chọn nhanh theo trạng thái và loại việc."
          title="Bộ lọc"
        />

        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>Trạng thái</Text>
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
          <Text style={styles.filterLabel}>Loại việc</Text>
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
      </Card>

      {error && items.length > 0 ? (
        <View style={styles.errorBanner}>
          <Ionicons color={colors.danger} name="cloud-offline-outline" size={18} />
          <Text style={styles.errorBannerText}>{error}</Text>
          <Pressable onPress={reload} testID="tasks-retry-banner">
            <Text style={styles.errorBannerAction}>Thử lại</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const empty = () => {
    if (loading) {
      return (
        <View style={styles.state}>
          <ActivityIndicator color={colors.primary} size="large" testID="tasks-loading" />
          <Text style={styles.stateText}>Đang tải công việc…</Text>
        </View>
      );
    }
    if (error) {
      return (
        <View style={styles.state}>
          <IconBadge name="cloud-offline-outline" size={52} tone="accentSoft" />
          <Text style={styles.stateTitle}>Chưa tải được danh sách</Text>
          <Text style={styles.errorText} testID="tasks-error">
            {error}
          </Text>
          <Button icon="refresh-outline" label="Thử lại" onPress={reload} testID="tasks-retry" />
        </View>
      );
    }
    return (
      <EmptyState
        actionLabel="Tạo việc"
        actionTestID="tasks-empty-create"
        description="Tạo công việc đầu tiên để bắt đầu sắp xếp một ngày tập trung nhẹ nhàng."
        icon="leaf-outline"
        onAction={() => router.push('/tasks/new')}
        testID="tasks-empty"
        title="Chưa có công việc nào"
      />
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
          <Text style={styles.endText}>Bạn đã xem hết danh sách.</Text>
          {/* Keeps the last card clear of the floating button, even on short lists. */}
          <View style={styles.fabClearance} />
        </>
      );
    }
    return null;
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <ScreenBackground />
      <FlatList
        contentContainerStyle={styles.content}
        data={items}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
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
        renderItem={({ item }) => <WorkItemCard item={item} onPress={() => openItem(item)} />}
        showsVerticalScrollIndicator={false}
      />

      <PressableScale
        accessibilityLabel="Tạo công việc mới"
        onPress={() => router.push('/tasks/new')}
        scaleTo={0.96}
        style={styles.fab}
        testID="tasks-create"
      >
        <Ionicons color={colors.white} name="add" size={20} />
        <Text style={styles.fabText}>Tạo việc</Text>
      </PressableScale>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: 136,
  },
  headerBlock: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  titleBlock: {
    gap: spacing.xxs,
  },
  eyebrow: {
    ...text.caption,
    color: colors.primary,
  },
  title: {
    ...text.h1,
  },
  subtitle: {
    ...text.small,
    maxWidth: 360,
  },
  hero: {
    minHeight: 156,
    padding: spacing.lg,
    borderRadius: radius.xl,
    overflow: 'hidden',
    justifyContent: 'center',
    ...shadows.floating,
  },
  heroCopy: {
    gap: spacing.xs,
    maxWidth: '72%',
    zIndex: 1,
  },
  heroEyebrow: {
    ...text.caption,
    color: colors.onDarkMuted,
  },
  heroTitle: {
    ...text.h2,
    color: colors.white,
  },
  heroPill: {
    alignSelf: 'flex-start',
    minHeight: 28,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 253, 248, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.xxs,
  },
  heroPillText: {
    color: colors.onDark,
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 16,
  },
  heroArt: {
    position: 'absolute',
    right: -8,
    bottom: -12,
    transform: [{ rotate: '-12deg' }],
  },
  heroRing: {
    position: 'absolute',
    right: -40,
    top: -48,
    width: 150,
    height: 150,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(244, 239, 227, 0.16)',
  },
  filterCard: {
    gap: spacing.sm,
  },
  filterGroup: {
    gap: 6,
  },
  filterLabel: {
    ...text.caption,
    color: colors.muted,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  separator: {
    height: spacing.sm,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  errorBannerText: {
    flex: 1,
    color: colors.danger,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  errorBannerAction: {
    color: colors.danger,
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
    color: colors.danger,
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
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 10,
    ...shadows.floating,
  },
  fabText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 20,
  },
});
