import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/theme/theme-context';
import { fonts, spacing, text } from '@/theme/tokens';

type Props = PropsWithChildren<{
  label: string;
  error?: string;
  hint?: string;
}>;

export function FormField({ label, error, hint, children }: Props) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.field}>
      <Text style={[text.label, { color: colors.text }]}>{label}</Text>
      {children}
      {error ? (
        <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  error: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  hint: {
    ...text.small,
    paddingTop: spacing.xxs,
  },
});
