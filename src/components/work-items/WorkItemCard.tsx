import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { IconBadge } from '@/components/ui/IconBadge';
import { Pill } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { workItemStatusTone, workItemTypeIcon } from '@/components/work-items/work-item-visuals';
import type { WorkItemDetail } from '@/core/api/types';
import { formatDeadline } from '@/services/work-item-format';
import { workItemStatusLabel, workItemTypeLabel } from '@/services/work-item-options';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, spacing } from '@/theme/tokens';

type Props = {
  item: WorkItemDetail;
  onPress: () => void;
};

export function WorkItemCard({ item, onPress }: Props) {
  const { colors } = useAppTheme();
  return (
    <PressableScale
      accessibilityLabel={`Mở công việc ${item.title}`}
      onPress={onPress}
      testID={`work-item-${item.id}`}
    >
      <Card padding="md" style={styles.card}>
        <View style={styles.row}>
          <IconBadge name={workItemTypeIcon(item.type)} size={46} tone="primarySoft" />
          <View style={styles.copy}>
            <View style={styles.topRow}>
              <Text style={[styles.type, { color: colors.primary }]}>
                {workItemTypeLabel(item.type)} · {item.complexity}
              </Text>
              <Pill
                label={workItemStatusLabel(item.status)}
                tone={workItemStatusTone(item.status)}
              />
            </View>
            <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>
              {item.title}
            </Text>
            {item.deadline ? (
              <View style={styles.metaRow}>
                <Ionicons color={colors.muted} name="calendar-outline" size={14} />
                <Text style={[styles.meta, { color: colors.muted }]}>Hạn chót: {formatDeadline(item.deadline)}</Text>
              </View>
            ) : null}
          </View>
          <Ionicons color={colors.primary} name="chevron-forward" size={16} style={styles.chevron} />
        </View>
      </Card>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  copy: {
    flex: 1,
    gap: 5,
    minWidth: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  type: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  meta: {
    flexShrink: 1,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  chevron: {
    marginTop: spacing.sm,
  },
});
