import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { SessionScoring } from '@/components/sessions/SessionScoring';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconBadge } from '@/components/ui/IconBadge';
import { Pill } from '@/components/ui/Pill';
import type { SessionRead } from '@/core/api/types';
import { useAuth } from '@/context/auth-context';
import {
  formatSessionGrossSeconds,
  formatSessionMoment,
  isSessionId,
} from '@/services/session-format';
import {
  isAbortedSessionRequest,
  toSessionError,
} from '@/services/session-error';
import { getFocusSession } from '@/services/session-service';
import { formatDuration, formatSessionStatus } from '@/services/session-time';
import { useAppTheme } from '@/theme/theme-context';
import {
  type AppColors,
  fonts,
  layout,
  radius,
  spacing,
  text,
} from '@/theme/tokens';

export const INVALID_SESSION_ID_MESSAGE = 'Mã phiên không hợp lệ. Kiểm tra lại liên kết.';

// Detail route for one known session id. It is intentionally not a history
// list: the backend still has no GET /sessions, so the only ids the app can show
// are the ones it received from start/current/end/detail.
export default function SessionResultScreen() {
  const { colors, styles } = useDetailTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const validId = isSessionId(id);
  const { profile } = useAuth();

  const [detail, setDetail] = useState<SessionRead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!validId || !id) {
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    let active = true;

    getFocusSession(id, controller.signal)
      .then((next) => {
        if (!active) {
          return;
        }
        setDetail(next);
        setError(null);
        setLoading(false);
      })
      .catch((failure: unknown) => {
        if (!active || controller.signal.aborted || isAbortedSessionRequest(failure)) {
          return;
        }
        setDetail(null);
        setError(toSessionError(failure, 'detail').message);
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, reloadKey, validId]);

  function retry() {
    setLoading(true);
    setReloadKey((current) => current + 1);
  }

  const back = () => router.back();

  if (!validId) {
    return (
      <Screen
        onBack={back}
        backTestID="session-detail-back"
        eyebrow="Phiên làm việc"
        title="Kết quả phiên"
      >
        <Card>
          <View style={styles.stateBlock}>
            <IconBadge name="alert-circle-outline" size={48} tone="accentSoft" />
            <Text style={styles.error} testID="session-detail-error">
              {INVALID_SESSION_ID_MESSAGE}
            </Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (loading && !detail) {
    return (
      <Screen
        onBack={back}
        backTestID="session-detail-back"
        eyebrow="Phiên làm việc"
        title="Kết quả phiên"
      >
        <Card>
          <View style={styles.stateBlock}>
            <ActivityIndicator
              color={colors.primary}
              testID="session-detail-loading"
            />
            <Text style={styles.stateText}>Đang tải phiên…</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (!detail) {
    return (
      <Screen
        onBack={back}
        backTestID="session-detail-back"
        eyebrow="Phiên làm việc"
        title="Kết quả phiên"
      >
        <Card>
          <View style={styles.stateBlock}>
            <IconBadge name="cloud-offline-outline" size={48} tone="accentSoft" />
            <Text style={styles.error} testID="session-detail-error">
              {error ?? 'Không tìm thấy phiên làm việc.'}
            </Text>
            <Button
              label="Thử lại"
              icon="refresh"
              onPress={retry}
              testID="session-detail-retry"
            />
          </View>
        </Card>
      </Screen>
    );
  }

  const isActive = detail.status === 'Active';
  const start = formatSessionMoment(detail.serverStartTime, profile?.timeZoneId);
  const end = formatSessionMoment(detail.serverEndTime, profile?.timeZoneId);
  const timeZoneId = start?.timeZoneId ?? end?.timeZoneId ?? 'local';
  // A profile without a time zone is as much a fallback as a wrong one, but the
  // user should be told which case it is.
  const fallbackReason = start?.fallbackReason ?? end?.fallbackReason ?? null;

  return (
    <Screen
      onBack={back}
      backTestID="session-detail-back"
      eyebrow="Phiên làm việc"
      title="Kết quả phiên"
    >
      <Card tone={isActive ? 'primary' : 'surface'} padding="xl">
        <View style={styles.heroTop}>
          <IconBadge
            name={isActive ? 'timer-outline' : 'checkmark'}
            size={48}
            tone={isActive ? 'light' : 'primarySoft'}
          />
          <Pill
            icon={isActive ? 'pulse' : 'flag-outline'}
            label={formatSessionStatus(detail.status)}
            testID="session-detail-status"
            tone={isActive ? 'light' : detail.status === 'Cancelled' ? 'muted' : 'primary'}
          />
        </View>

        <View>
          <Text style={[styles.heroCaption, isActive && styles.onDarkMuted]}>
            Thời lượng ghi nhận
          </Text>
          <Text
            style={[styles.heroValue, isActive && styles.onDark]}
            testID="session-detail-gross"
          >
            {formatSessionGrossSeconds(detail.grossSeconds)}
          </Text>
        </View>

        <View style={[styles.plannedRow, isActive && styles.plannedRowOnDark]}>
          <View style={styles.plannedCopy}>
            <Ionicons
              color={isActive ? colors.onDarkMuted : colors.muted}
              name="hourglass-outline"
              size={16}
            />
            <Text style={[styles.plannedLabel, isActive && styles.onDarkMuted]}>
              Thời lượng dự kiến
            </Text>
          </View>
          <Text style={[styles.plannedValue, isActive && styles.onDark]}>
            {formatDuration(detail.plannedSeconds)}
          </Text>
        </View>
      </Card>

      <SessionScoring data={detail} active={isActive} />

      <Card>
        <View style={styles.sectionHeader}>
          <IconBadge name="calendar-outline" size={38} tone="primarySoft" />
          <Text style={styles.sectionTitle}>Mốc thời gian</Text>
        </View>
        <View style={styles.timeline}>
          <TimelineRow
            icon="play-outline"
            label="Bắt đầu"
            value={start?.text ?? 'Không đọc được giờ bắt đầu'}
            testID="session-detail-start"
          />
          <View style={styles.timelineRule} />
          <TimelineRow
            icon="stop-outline"
            label="Kết thúc"
            value={isActive ? 'Chưa kết thúc' : (end?.text ?? 'Không đọc được giờ kết thúc')}
            testID="session-detail-end"
          />
        </View>

        <View style={styles.timeZoneRow}>
          <Ionicons color={colors.muted} name="globe-outline" size={16} />
          <Text style={styles.timeZoneText} testID="session-detail-timezone">
            Múi giờ hiển thị: {timeZoneId}
          </Text>
        </View>
        {fallbackReason ? (
          <View style={styles.warning} testID="session-detail-timezone-fallback">
            <Ionicons color={colors.accentText} name="information-circle" size={18} />
            <Text style={styles.warningText}>
              {fallbackReason === 'missing'
                ? 'Hồ sơ chưa có múi giờ nên đang hiển thị giờ cục bộ của máy.'
                : 'Múi giờ trong hồ sơ không hợp lệ nên đang hiển thị giờ cục bộ của máy.'}
            </Text>
          </View>
        ) : null}
      </Card>

      {isActive ? (
        <>
          <Card tone="primarySoft">
            <View style={styles.activeRow}>
              <IconBadge name="pulse" size={40} tone="surface" />
              <Text style={styles.activeNote} testID="session-detail-active-note">
                Phiên này vẫn đang chạy nên chưa có giờ kết thúc và thời gian ghi nhận.
              </Text>
            </View>
          </Card>
          <Button
            icon="arrow-forward"
            label="Mở tab Tập trung"
            onPress={() => router.push('/focus')}
            testID="session-detail-open-focus"
          />
        </>
      ) : null}
    </Screen>
  );
}

function TimelineRow({
  icon,
  label,
  value,
  testID,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
  testID: string;
}) {
  const { colors, styles } = useDetailTheme();
  return (
    <View style={styles.timelineRow}>
      <View style={styles.timelineIcon}>
        <Ionicons color={colors.primary} name={icon} size={16} />
      </View>
      <Text style={styles.timelineLabel}>{label}</Text>
      <Text style={styles.timelineValue} testID={testID}>
        {value}
      </Text>
    </View>
  );
}

function useDetailTheme() {
  const { colors } = useAppTheme();
  const styles = useMemo(() => detailStyles(colors), [colors]);
  return { colors, styles };
}

const detailStyles = (colors: AppColors) => StyleSheet.create({
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  heroCaption: {
    ...text.caption,
    color: colors.muted,
    marginTop: spacing.lg,
  },
  heroValue: {
    fontFamily: fonts.extrabold,
    fontSize: 44,
    lineHeight: 52,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  onDark: {
    color: colors.onDark,
  },
  onDarkMuted: {
    color: colors.onDarkMuted,
  },
  plannedRow: {
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  plannedRowOnDark: {
    borderTopColor: 'rgba(244, 239, 227, 0.18)',
  },
  plannedCopy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  plannedLabel: {
    ...text.smallMedium,
    color: colors.muted,
  },
  plannedValue: {
    fontFamily: fonts.bold,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...text.h3,
    color: colors.text,
  },
  timeline: {
    gap: spacing.sm,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 32,
  },
  timelineIcon: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineLabel: {
    ...text.smallMedium,
    color: colors.muted,
    flex: 0,
  },
  timelineValue: {
    flex: 1,
    textAlign: 'right',
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  timelineRule: {
    width: 1,
    height: 10,
    marginLeft: 14,
    backgroundColor: colors.border,
  },
  timeZoneRow: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  timeZoneText: {
    ...text.small,
    color: colors.muted,
    flex: 1,
  },
  warning: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  warningText: {
    ...text.small,
    flex: 1,
    color: colors.accentText,
  },
  activeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  activeNote: {
    ...text.small,
    flex: 1,
    color: colors.primaryDeep,
  },
  stateBlock: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    maxWidth: layout.maxContentWidth,
  },
  stateText: {
    ...text.small,
    color: colors.muted,
  },
  error: {
    ...text.bodyMedium,
    color: colors.danger,
    textAlign: 'center',
  },
});
