import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { useSessionClock, type ActiveFocusSession } from '@/context/session-context';
import { computeSessionTiming, formatDuration } from '@/services/session-time';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, layout, radius, spacing } from '@/theme/tokens';

export function RunningSessionBar({ session }: { session: ActiveFocusSession }) {
  const { colors } = useAppTheme();
  const router = useRouter();
  const { elapsedSeconds } = computeSessionTiming(session, useSessionClock());
  const elapsed = formatDuration(elapsedSeconds);

  return (
    <View style={[styles.wrapper, { backgroundColor: colors.background }]}>
      <PressableScale
        accessibilityLabel={`Về phiên đang chạy, ${session.workItemTitle}, đã trôi ${elapsed}`}
        onPress={() => router.navigate('/(tabs)/focus')}
        style={[styles.bar, { backgroundColor: colors.primary }]}
        testID="running-session-bar"
      >
        <Ionicons name="time-outline" color={colors.backgroundDeep} size={24} />
        <Text style={[styles.timer, { color: colors.backgroundDeep }]} testID="running-session-timer">
          {elapsed}
        </Text>
        <Text style={[styles.label, { color: colors.backgroundDeep }]}>Về phiên đang chạy</Text>
        <Ionicons name="chevron-up" color={colors.backgroundDeep} size={20} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  bar: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: layout.maxContentWidth,
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
    borderRadius: radius.sm,
  },
  timer: { fontFamily: fonts.bold, fontSize: 22, fontVariant: ['tabular-nums'] },
  label: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, textAlign: 'center' },
});
