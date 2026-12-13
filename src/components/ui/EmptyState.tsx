import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import type { IoniconName } from '@/components/ui/icons';
import { useAppTheme } from '@/theme/theme-context';
import { radius, spacing, text } from '@/theme/tokens';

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
  const { colors } = useAppTheme();
  return (
    <View
      style={[styles.container, compact ? styles.compact : null]}
      testID={testID}
    >
      <View style={styles.art}>
        <View style={[styles.artInner, { backgroundColor: colors.primarySoft }]}>
          <Ionicons color={colors.primary} name={icon} size={compact ? 22 : 30} />
        </View>
        <View style={[styles.dot, { backgroundColor: colors.accentSoft, borderColor: colors.background }]} />
      </View>
      <Text style={[text.h3, { color: colors.text, textAlign: 'center' }]}>{title}</Text>
      {description ? <Text style={[styles.description, { color: colors.muted }]}>{description}</Text> : null}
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
    borderWidth: 3,
  },
  description: {
    ...text.small,
    textAlign: 'center',
    maxWidth: 300,
  },
});
