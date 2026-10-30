import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import type { IoniconName } from '@/components/ui/icons';
import { colors, radius, spacing, text } from '@/theme/tokens';

type Props = {
  title: string;
  description?: string;
  icon?: IoniconName;
  actionLabel?: string;
  onAction?: () => void;
  actionTestID?: string;
  testID?: string;
  compact?: boolean;
};

export function EmptyState({
  title,
  description,
  icon = 'leaf-outline',
  actionLabel,
  onAction,
  actionTestID,
  testID,
  compact = false,
}: Props) {
  return (
    <View
      style={[styles.container, compact ? styles.compact : null]}
      testID={testID}
    >
      <View style={styles.art}>
        <View style={styles.artInner}>
          <Ionicons color={colors.primary} name={icon} size={compact ? 22 : 30} />
        </View>
        <View style={styles.dot} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <Button
          icon="add"
          label={actionLabel}
          onPress={onAction}
          testID={actionTestID}
          variant="secondary"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  compact: {
    paddingVertical: spacing.lg,
  },
  art: {
    width: 82,
    height: 82,
    marginBottom: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artInner: {
    width: 66,
    height: 66,
    borderRadius: radius.xxl,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
    right: 4,
    top: 8,
    width: 14,
    height: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    borderWidth: 3,
    borderColor: colors.background,
  },
  title: {
    ...text.h3,
    textAlign: 'center',
  },
  description: {
    ...text.small,
    textAlign: 'center',
    maxWidth: 300,
  },
});
