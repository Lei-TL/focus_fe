import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { IconBadge } from '@/components/ui/IconBadge';
import { PressableScale } from '@/components/ui/PressableScale';
import { useAuth } from '@/context/auth-context';
import { useSession } from '@/context/session-context';
import { isSessionError, type SessionError } from '@/services/session-error';
import {
  clampSessionMinutes,
  minutesToPlannedSeconds,
  sessionDurationOptions,
} from '@/services/session-time';
import { colors, fonts, radius, spacing, text } from '@/theme/tokens';

type Props = {
  workItemId: string;
  workItemTitle: string;
  onStarted?: () => void;
};

export function StartSessionPanel({ workItemId, workItemTitle, onStarted }: Props) {
  const { profile } = useAuth();
  const { start, resume, isStarting } = useSession();
  const defaultMinutes = clampSessionMinutes(profile?.defaultSessionMinutes);
  const options = useMemo(
    () => sessionDurationOptions(profile?.defaultSessionMinutes),
    [profile?.defaultSessionMinutes]
  );
  // Follow the profile default until the user picks a duration. Deriving it
  // also covers a profile that arrives after mount: `defaultMinutes` is then
  // already clamped to 15–90, so the matching chip is highlighted and that
  // value is sent instead of the pre-profile guess.
  const [pickedMinutes, setPickedMinutes] = useState<number | null>(null);
  const minutes = pickedMinutes ?? defaultMinutes;
  const [error, setError] = useState<SessionError | null>(null);
  const [resuming, setResuming] = useState(false);
  const submitRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const busy = isStarting || resuming;

  async function submit() {
    if (submitRef.current || busy) {
      return;
    }
    submitRef.current = true;
    setError(null);
    try {
      await start({
        workItemId,
        workItemTitle,
        plannedSeconds: minutesToPlannedSeconds(minutes),
      });
      if (mountedRef.current) {
        onStarted?.();
      }
    } catch (startError) {
      if (mountedRef.current) {
        setError(
          isSessionError(startError)
            ? startError
            : { code: 'unknown', message: 'Đã có lỗi xảy ra. Vui lòng thử lại.' }
        );
      }
    } finally {
      submitRef.current = false;
    }
  }

  async function openActiveSession() {
    if (!error?.sessionId || submitRef.current) {
      return;
    }
    submitRef.current = true;
    setResuming(true);
    try {
      // Do not reuse this panel's title: the active session may belong to a
      // different work item. The provider resolves the title from the server.
      await resume(error.sessionId);
      if (mountedRef.current) {
        setError(null);
        onStarted?.();
      }
    } catch (resumeError) {
      if (mountedRef.current) {
        setError(
          isSessionError(resumeError)
            ? resumeError
            : { code: 'unknown', message: 'Không mở được phiên đang chạy. Vui lòng thử lại.' }
        );
      }
    } finally {
      if (mountedRef.current) {
        setResuming(false);
      }
      submitRef.current = false;
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <View style={styles.heading}>
          <IconBadge iconSize={16} name="time-outline" size={34} tone="primarySoft" />
          <Text style={styles.label}>Thời lượng</Text>
        </View>
        <Text style={styles.minutes}>{minutes} phút</Text>
      </View>

      <View style={styles.chipRow}>
        {options.map((option) => (
          <Chip
            key={option}
            disabled={busy}
            label={`${option} phút`}
            onPress={() => setPickedMinutes(option)}
            selected={minutes === option}
            testID={`session-duration-${option}`}
          />
        ))}
      </View>

      <Button
        icon="play"
        label="Bắt đầu tập trung"
        loading={busy}
        loadingTestID="session-starting"
        onPress={() => void submit()}
        testID="session-start"
      />

      {error ? (
        <View style={styles.errorBlock}>
          <Text style={styles.error} testID="session-start-error">
            {error.message}
          </Text>
          {error.code === 'activeSessionExists' && error.sessionId ? (
            <PressableScale
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={() => void openActiveSession()}
              scaleTo={0.96}
              testID="session-open-active"
            >
              <Text style={styles.linkText}>Mở phiên đang chạy</Text>
            </PressableScale>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  label: {
    ...text.h3,
    fontSize: 16,
    lineHeight: 22,
  },
  minutes: {
    color: colors.primary,
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  errorBlock: {
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  error: {
    color: colors.danger,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  linkText: {
    color: colors.primary,
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    paddingVertical: spacing.xs,
  },
});
