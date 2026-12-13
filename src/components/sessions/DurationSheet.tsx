import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { TextField } from '@/components/ui/TextField';
import {
  MAX_SESSION_MINUTES,
  MIN_SESSION_MINUTES,
  SESSION_DURATION_PRESETS,
  formatPlannedEnd,
  parseSessionMinutes,
} from '@/services/session-time';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, spacing } from '@/theme/tokens';

type Props = {
  minutes: number;
  onApply: (minutes: number) => void;
  onDismiss: () => void;
};

const choices = [...SESSION_DURATION_PRESETS, 'custom'] as const;
const range = `${MIN_SESSION_MINUTES}–${MAX_SESSION_MINUTES}`;

export function DurationSheet({ minutes, onApply, onDismiss }: Props) {
  const { colors } = useAppTheme();
  const [choice, setChoice] = useState<(typeof choices)[number]>(
    () => SESSION_DURATION_PRESETS.find((value) => value === minutes) ?? 'custom'
  );
  const [custom, setCustom] = useState(String(minutes));
  const draft = choice === 'custom' ? parseSessionMinutes(custom) : choice;

  return (
    <BottomSheet
      visible
      title="Thời lượng"
      closeTestID="session-duration-close"
      testID="session-duration-sheet"
      onClose={onDismiss}
    >
      <View accessibilityRole="radiogroup">
        {choices.map((value) => {
          const checked = value === choice;
          const label = value === 'custom' ? 'Tùy chỉnh' : `${value} phút`;
          return (
            <PressableScale
              key={value}
              accessibilityLabel={label}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              onPress={() => setChoice(value)}
              style={[styles.row, { borderBottomColor: colors.border }]}
              testID={`session-duration-${value}`}
            >
              <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
              <Ionicons
                color={checked ? colors.primary : colors.muted}
                name={checked ? 'radio-button-on-outline' : 'radio-button-off-outline'}
                size={26}
              />
            </PressableScale>
          );
        })}
      </View>
      {choice === 'custom' ? (
        <TextField
          autoFocus
          selectTextOnFocus
          label="Số phút"
          inputMode="numeric"
          returnKeyType="done"
          value={custom}
          onChangeText={setCustom}
          error={draft === null ? `Nhập số phút nguyên từ ${MIN_SESSION_MINUTES} đến ${MAX_SESSION_MINUTES}.` : undefined}
          hint={`${range} phút`}
          testID="session-duration-input"
        />
      ) : null}
      {draft !== null ? (
        <Text style={[styles.estimate, { color: colors.muted }]} testID="session-planned-end">
          Dự kiến kết thúc lúc {formatPlannedEnd(new Date(), draft)}
        </Text>
      ) : null}
      <Button
        disabled={draft === null}
        label="Áp dụng"
        onPress={() => { if (draft !== null) onApply(draft); }}
        style={styles.apply}
        testID="session-duration-apply"
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 54,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  label: { flexShrink: 1, fontFamily: fonts.medium, fontSize: 18, lineHeight: 26 },
  estimate: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
  apply: { minHeight: 56, borderRadius: 12 },
});
