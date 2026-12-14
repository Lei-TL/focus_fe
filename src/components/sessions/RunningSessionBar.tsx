import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import {
  useSessionClock,
  type ActiveFocusSession,
  type SessionPauseState,
} from '@/context/session-context';
import {
  computeSessionTiming,
  formatDuration,
  MAX_SESSION_PAUSE_SECONDS,
} from '@/services/session-time';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, layout, radius, shadows, spacing } from '@/theme/tokens';

export function RunningSessionBar({
  session,
  pauseState,
}: {
  session: ActiveFocusSession;
  pauseState?: SessionPauseState;
}) {
  const { colors } = useAppTheme();
  const router = useRouter();
  const nowMs = useSessionClock();
  const maxPauseMs = MAX_SESSION_PAUSE_SECONDS * 1000;
  const livePausedMs = pauseState
    ? Math.min(
        maxPauseMs,
        pauseState.accumulatedPausedMs +
          (pauseState.isPaused && pauseState.pausedAtMs !== null
            ? Math.max(0, nowMs - pauseState.pausedAtMs)
            : 0)
      )
    : 0;
  const { elapsedSeconds } = computeSessionTiming(session, nowMs, Math.floor(livePausedMs / 1000));
  const elapsed = formatDuration(elapsedSeconds);
  const paused = Boolean(pauseState?.isPaused);

  return (
    <View style={[styles.wrapper, { backgroundColor: colors.backgroundDeep }]}>
      <PressableScale
        accessibilityLabel={`Về phiên đang chạy, ${session.workItemTitle}, đã trôi ${elapsed}`}
        onPress={() => router.navigate('/(tabs)/focus')}
        style={[
          styles.bar,
          {
            backgroundColor: colors.surfaceRaised,
            borderColor: colors.warmBorder,
          },
        ]}
        testID="running-session-bar"
      >
        <View style={[styles.pulseHalo, { backgroundColor: colors.warmSoft }]}>
          <View style={[styles.pulseDot, { backgroundColor: colors.warm }]} />
        </View>
        <Text style={[styles.timer, { color: colors.warmText }]} testID="running-session-timer">
          {elapsed}
        </Text>
        <Text numberOfLines={1} style={[styles.label, { color: colors.text }]}>
          {paused ? 'Đang tạm dừng' : 'Về phiên đang chạy'}
        </Text>
        <Ionicons name="chevron-up" color={colors.muted} size={18} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { paddingHorizontal: spacing.sm, paddingTop: spacing.xs, paddingBottom: 4 },
  bar: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: layout.maxContentWidth,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.lg,
    ...shadows.floating,
  },
  pulseHalo: {
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
  },
  timer: { fontFamily: fonts.bold, fontSize: 18, fontVariant: ['tabular-nums'] },
  label: { flex: 1, fontFamily: fonts.medium, fontSize: 14 },
});
