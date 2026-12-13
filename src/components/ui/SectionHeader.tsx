import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, spacing, text } from '@/theme/tokens';

type Props = {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTestID?: string;
  actionDisabled?: boolean;
};

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
  actionTestID,
  actionDisabled = false,
}: Props) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.row}>
      <View style={styles.copy}>
        <Text style={[text.h3, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[text.small, { color: colors.muted }]}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <PressableScale
          accessibilityState={{ disabled: actionDisabled }}
          disabled={actionDisabled}
          onPress={onAction}
          scaleTo={0.96}
          testID={actionTestID}
          style={[styles.action, actionDisabled ? styles.disabled : null]}
        >
          <Text style={[styles.actionLabel, { color: colors.primary }]}>{actionLabel}</Text>
          <Ionicons color={colors.primary} name="chevron-forward" size={14} />
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  action: {
    minHeight: 44,
    paddingLeft: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  actionLabel: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
  },
  disabled: {
    opacity: 0.5,
  },
});
