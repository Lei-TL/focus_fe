import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import type { WorkItemDetail } from '@/core/api/types';
import { formatDeadline } from '@/services/work-item-format';
import { workItemStatusLabel, workItemTypeLabel } from '@/services/work-item-options';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, radius, spacing } from '@/theme/tokens';

type Props = {
  item: WorkItemDetail;
  onPress: () => void;
  onQuickStart?: () => void;
  quickStartDisabled?: boolean;
};

export function WorkItemCard({ item, onPress, onQuickStart, quickStartDisabled }: Props) {
  const { colors } = useAppTheme();
  const dotColor =
    item.status === 'Open' ? colors.warm : item.status === 'Done' ? colors.moss : colors.muted;
  const canQuickStart = item.status === 'Open' && Boolean(onQuickStart);

  return (
    <View style={[styles.row, { borderBottomColor: colors.hairline }]}>
      <PressableScale
        accessibilityLabel={`Mở công việc ${item.title}`}
        onPress={onPress}
        scaleTo={0.985}
        style={styles.mainPress}
        testID={`work-item-${item.id}`}
      >
        <View style={[styles.dot, { backgroundColor: dotColor }]} />
        <View style={styles.copy}>
          <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>
            {item.title}
          </Text>
          <View style={styles.metaLine}>
            <Text style={[styles.type, { color: colors.primary }]}>
              {workItemTypeLabel(item.type)} · {item.complexity}
            </Text>
            <View style={[styles.metaDot, { backgroundColor: colors.muted }]} />
            <Text style={[styles.status, { color: colors.muted }]}>
              {workItemStatusLabel(item.status)}
            </Text>
          </View>
          {item.deadline ? (
            <View style={styles.deadlineRow}>
              <Ionicons color={colors.muted} name="calendar-outline" size={13} />
              <Text style={[styles.meta, { color: colors.muted }]}>
                Hạn chót: {formatDeadline(item.deadline)}
              </Text>
            </View>
          ) : null}
        </View>
        {!canQuickStart ? (
          <Ionicons color={colors.muted} name="chevron-forward" size={16} style={styles.chevron} />
        ) : null}
      </PressableScale>
      {canQuickStart ? (
        <PressableScale
          accessibilityLabel={`Bắt đầu ngay ${item.title}`}
          accessibilityRole="button"
          accessibilityState={{ disabled: quickStartDisabled }}
          disabled={quickStartDisabled}
          onPress={onQuickStart}
          scaleTo={0.92}
          style={[
            styles.playButton,
            { backgroundColor: colors.warmSoft, borderColor: colors.warmBorder },
          ]}
          testID={`work-item-start-${item.id}`}
        >
          <Ionicons color={colors.warmText} name="play" size={15} style={styles.playIcon} />
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 16,
    paddingHorizontal: spacing.xxs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  mainPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    minWidth: 0,
  },
  playButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: {
    marginLeft: 2,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    marginTop: 7,
  },
  copy: {
    flex: 1,
    gap: 5,
    minWidth: 0,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 22,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  type: {
    flexShrink: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: radius.pill,
    opacity: 0.65,
  },
  status: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  deadlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  meta: {
    flexShrink: 1,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  chevron: {
    marginTop: 4,
  },
});
