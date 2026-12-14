import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { DurationSheet } from '@/components/sessions/DurationSheet';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { useAuth } from '@/context/auth-context';
import { useDisplayPreferences } from '@/context/display-preferences';
import { useSession } from '@/context/session-context';
import {
  readLastDurationMinutes,
  saveLastDurationMinutes,
} from '@/services/duration-preference';
import { isSessionError, type SessionError } from '@/services/session-error';
import {
  MAX_SESSION_MINUTES,
  MIN_SESSION_MINUTES,
  clampSessionMinutes,
  minutesToPlannedSeconds,
} from '@/services/session-time';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, radius, spacing } from '@/theme/tokens';

type Props = {
  workItemId: string;
  workItemTitle: string;
  disabled?: boolean;
  onStarted?: () => void;
};

export function StartSessionPanel(props: Props) {
  const { profile } = useAuth();
  // Changing work items keeps the draft. Changing accounts discards it, including an open sheet.
  return (
    <AccountStartPanel
      key={profile?.id}
      {...props}
      userId={profile?.id}
      defaultMinutes={clampSessionMinutes(profile?.defaultSessionMinutes)}
    />
  );
}

function AccountStartPanel({
  workItemId, workItemTitle, disabled, onStarted, userId, defaultMinutes,
}: Props & { userId?: string; defaultMinutes: number }) {
  const { colors } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const { durationMinutes, ready } = useDisplayPreferences();
  const { start, resume, isStarting, isEnding, state, recovery, checkedOnce } = useSession();
  const [lastMinutes, setLastMinutes] = useState<number | null>(null);
  const [pickedMinutes, setPickedMinutes] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [failure, setFailure] = useState<{ itemId: string; reason: SessionError } | null>(null);
  const [resuming, setResuming] = useState(false);
  const submitRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    if (userId) {
      void readLastDurationMinutes(userId).then((stored) => {
        if (mountedRef.current && stored !== null) setLastMinutes(stored);
      });
    }
    return () => { mountedRef.current = false; };
  }, [userId]);

  // Focus keeps starts disabled while the Open list is refreshing or failed.
  // A new list supersedes a closed-item result, even if another item is selected.
  if (disabled && failure?.reason.code === 'workItemNotOpen') {
    setFailure(null);
  }

  const minutes = pickedMinutes ?? durationMinutes ?? lastMinutes ?? defaultMinutes;
  const error = failure?.itemId === workItemId || failure?.reason.code === 'activeSessionExists'
    ? failure.reason : null;
  const conflictId = error?.code === 'activeSessionExists' ? error.sessionId : undefined;
  const busy = isStarting || isEnding || resuming;
  const blocked = disabled || !userId || !ready || !checkedOnce || recovery.status !== 'idle' ||
    state.kind === 'active' || error?.code === 'workItemNotOpen' || !!conflictId;

  async function submit() {
    if (submitRef.current || busy || blocked || !userId) return;
    submitRef.current = true;
    setFailure(null);
    try {
      await start({
        workItemId,
        workItemTitle,
        plannedSeconds: minutesToPlannedSeconds(minutes),
      });
      void saveLastDurationMinutes(userId, minutes);
      if (mountedRef.current) onStarted?.();
    } catch (startError) {
      if (mountedRef.current) {
        setFailure({
          itemId: workItemId,
          reason: isSessionError(startError)
            ? startError
            : { code: 'unknown', message: 'Không bắt đầu được phiên. Vui lòng thử lại.' },
        });
      }
    } finally {
      submitRef.current = false;
    }
  }

  async function openActiveSession() {
    if (!conflictId || submitRef.current || busy) return;
    submitRef.current = true;
    setResuming(true);
    try {
      // The existing session can belong to another task. Its title comes from the server.
      await resume(conflictId);
      if (mountedRef.current) {
        setFailure(null);
        onStarted?.();
      }
    } catch (resumeError) {
      if (mountedRef.current) {
        const message = isSessionError(resumeError)
          ? resumeError.message : 'Không mở được phiên đang chạy. Vui lòng thử lại.';
        setFailure({
          itemId: workItemId,
          reason: { code: 'activeSessionExists', sessionId: conflictId, message },
        });
      }
    } finally {
      if (mountedRef.current) setResuming(false);
      submitRef.current = false;
    }
  }

  function stepButton(delta: number) {
    const decrease = delta < 0;
    const unavailable = busy || (decrease ? minutes <= MIN_SESSION_MINUTES : minutes >= MAX_SESSION_MINUTES);
    return (
      <PressableScale
        accessibilityLabel={decrease ? 'Giảm 5 phút' : 'Tăng 5 phút'}
        accessibilityState={{ disabled: unavailable }}
        disabled={unavailable}
        onPress={() => setPickedMinutes(clampSessionMinutes(minutes + delta))}
        style={[
          styles.stepButton,
          { backgroundColor: colors.surface },
          unavailable && styles.disabled,
        ]}
        testID={decrease ? 'session-duration-decrease' : 'session-duration-increase'}
      >
        <Ionicons color={colors.text} name={decrease ? 'remove' : 'add'} size={22} />
      </PressableScale>
    );
  }

  if (state.kind === 'active') {
    return onStarted ? <Button label="Mở phiên đang chạy" onPress={onStarted} /> : null;
  }

  return (
    <View style={styles.container}>
      <View style={[styles.stepper, { backgroundColor: colors.surfaceMuted }]} testID="session-duration-stepper">
        {stepButton(-5)}
        <PressableScale
          accessibilityLabel={`Thời lượng, ${minutes} phút`}
          accessibilityHint="Chọn số phút cho phiên"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={() => setSheetOpen(true)}
          style={styles.value}
          testID="session-duration"
        >
          <Text style={[styles.minutes, width / fontScale < 360 && styles.smallMinutes, { color: colors.text }]}>
            {minutes} phút
          </Text>
        </PressableScale>
        {stepButton(5)}
      </View>

      {error ? (
        <Text
          accessibilityRole="alert"
          style={[styles.error, { color: colors.danger }]}
          testID="session-start-error"
        >
          {error.message}
        </Text>
      ) : null}
      {conflictId ? (
        <Button
          label="Mở phiên đang chạy"
          loading={busy}
          onPress={() => void openActiveSession()}
          style={styles.start}
          testID="session-open-active"
        />
      ) : (
        <Button
          icon="play-outline"
          label="Bắt đầu"
          disabled={blocked}
          loading={busy}
          loadingTestID="session-starting"
          onPress={() => void submit()}
          style={styles.start}
          testID="session-start"
        />
      )}

      {sheetOpen ? (
        <DurationSheet
          minutes={minutes}
          onApply={(value) => {
            setPickedMinutes(value);
            setSheetOpen(false);
          }}
          onDismiss={() => setSheetOpen(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 76,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 22,
  },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  value: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  minutes: {
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 34,
    lineHeight: 44,
    fontVariant: ['tabular-nums'],
  },
  smallMinutes: { fontSize: 26, lineHeight: 36 },
  start: { minHeight: 56 },
  error: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
});
