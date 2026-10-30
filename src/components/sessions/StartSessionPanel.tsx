import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { IconBadge } from '@/components/ui/IconBadge';
import { PressableScale } from '@/components/ui/PressableScale';
import { useAuth } from '@/context/auth-context';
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
  formatPlannedEnd,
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
  // Follow the last successfully started duration, then the profile default,
  // until the user picks a duration. Deriving the fallbacks also covers values
  // that arrive after mount without blocking the first render.
  const [lastMinutes, setLastMinutes] = useState<number | null>(null);
  const [pickedMinutes, setPickedMinutes] = useState<number | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const minutes = pickedMinutes ?? lastMinutes ?? defaultMinutes;
  const stepperVisible = customOpen || !options.includes(minutes);
  const [error, setError] = useState<SessionError | null>(null);
  const [resuming, setResuming] = useState(false);
  const pickedRef = useRef(false);
  const submitRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void readLastDurationMinutes().then((stored) => {
      if (active && stored !== null && !pickedRef.current) {
        setLastMinutes(stored);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const busy = isStarting || resuming;

  function chooseMinutes(value: number) {
    pickedRef.current = true;
    setPickedMinutes(value);
    setCustomOpen(false);
  }

  function stepMinutes(delta: number) {
    pickedRef.current = true;
    setCustomOpen(true);
    setPickedMinutes((current) => clampSessionMinutes((current ?? minutes) + delta));
  }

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
      void saveLastDurationMinutes(minutes);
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

  const decreaseDisabled = busy || minutes <= MIN_SESSION_MINUTES;
  const increaseDisabled = busy || minutes >= MAX_SESSION_MINUTES;

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <View style={styles.heading}>
          <IconBadge iconSize={16} name="time-outline" size={34} tone="primarySoft" />
          <Text style={styles.label}>Thời lượng</Text>
        </View>
        <Text style={styles.minutes}>{minutes} phút</Text>
      </View>

      <View style={styles.planned}>
        <Text style={styles.plannedEnd} testID="session-planned-end">
          Dự kiến kết thúc {formatPlannedEnd(new Date(), minutes)}
        </Text>
        <Text style={styles.plannedHint}>Giờ máy, chỉ để ước tính; máy chủ vẫn là nguồn chuẩn.</Text>
      </View>

      <View style={styles.chipRow}>
        {options.map((option) => (
          <Chip
            key={option}
            disabled={busy}
            label={`${option} phút`}
            onPress={() => chooseMinutes(option)}
            selected={minutes === option}
            testID={`session-duration-${option}`}
          />
        ))}
        <Chip
          disabled={busy}
          label="Khác"
          onPress={() => setCustomOpen(true)}
          selected={stepperVisible}
          testID="session-duration-custom"
        />
      </View>

      {stepperVisible ? (
        <View style={styles.stepper} testID="session-duration-stepper">
          <PressableScale
            accessibilityLabel="Giảm 5 phút"
            accessibilityState={{ disabled: decreaseDisabled }}
            disabled={decreaseDisabled}
            onPress={() => stepMinutes(-5)}
            scaleTo={0.94}
            style={[styles.stepButton, decreaseDisabled ? styles.stepDisabled : null]}
            testID="session-duration-decrease"
          >
            <Ionicons color={colors.primary} name="remove" size={18} />
          </PressableScale>
          <View style={styles.stepValue}>
            <Text style={styles.stepMinutes}>{minutes} phút</Text>
            <Text style={styles.stepCaption}>Bước 5 phút</Text>
          </View>
          <PressableScale
            accessibilityLabel="Tăng 5 phút"
            accessibilityState={{ disabled: increaseDisabled }}
            disabled={increaseDisabled}
            onPress={() => stepMinutes(5)}
            scaleTo={0.94}
            style={[styles.stepButton, increaseDisabled ? styles.stepDisabled : null]}
            testID="session-duration-increase"
          >
            <Ionicons color={colors.primary} name="add" size={18} />
          </PressableScale>
        </View>
      ) : null}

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
  planned: {
    gap: 2,
    marginTop: -spacing.xs,
  },
  plannedEnd: {
    color: colors.primaryDeep,
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  plannedHint: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xxs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDisabled: {
    opacity: 0.45,
  },
  stepValue: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  stepMinutes: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  stepCaption: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 15,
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
