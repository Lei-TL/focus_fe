import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { StartSessionPanel } from '@/components/sessions/StartSessionPanel';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconBadge } from '@/components/ui/IconBadge';
import { Pill } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { SectionHeader } from '@/components/ui/SectionHeader';
import {
  useSession,
  type ActiveFocusSession,
  type SessionRecovery,
} from '@/context/session-context';
import { useWorkItems } from '@/hooks/use-work-items';
import {
  alertsSupported,
  readSessionAlertDecision,
  recordSessionAlertDeclined,
  requestSessionAlertPermission,
} from '@/services/session-alerts';
import { isSessionError } from '@/services/session-error';
import type { WorkItemFilters } from '@/services/work-items-service';
import { workItemStatusLabel, workItemTypeLabel } from '@/services/work-item-options';
import {
  computeSessionTiming,
  formatDuration,
  formatSessionStatus,
  formatSessionTimer,
} from '@/services/session-time';
import {
  colors,
  fonts,
  gradients,
  radius,
  spacing,
  text,
} from '@/theme/tokens';

// The focus tab only starts sessions on items that are still Open.
const FOCUS_FILTERS: WorkItemFilters = { status: 'Open', type: null };

export default function FocusScreen() {
  const { state, isEnding, end, dismissResult, events, recovery, checkedOnce, checkCurrent } =
    useSession();
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [endError, setEndError] = useState<string | null>(null);
  const [pendingEnd, setPendingEnd] = useState<'Completed' | 'Cancelled' | null>(null);
  const [askAlerts, setAskAlerts] = useState(false);
  const [alertRequesting, setAlertRequesting] = useState(false);
  const endRequestRef = useRef(false);
  const alertRequestRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const {
    items,
    filters,
    setFilters,
    loading,
    refreshing,
    loadingMore,
    error: listError,
    hasMore,
    reload,
    refresh,
    loadMore,
  } = useWorkItems({
    // The list is hidden while a session is running or its result is shown, so
    // there is nothing to fetch in those states.
    enabled: state.kind === 'idle',
    initialFilters: FOCUS_FILTERS,
  });

  const selectedItem =
    selectedId === null ? null : items.find((item) => item.id === selectedId) ?? null;

  useEffect(() => {
    if (filters.status !== 'Open' || filters.type !== null) {
      setFilters({ status: 'Open', type: null });
    }
  }, [filters.status, filters.type, setFilters]);

  // Work items created or closed on other screens must show up here when the
  // user comes back to this tab; the tab stays mounted between visits. The
  // current session is re-checked on every focus, but the provider coalesces
  // checks that happen within a few seconds of each other.
  const firstFocusRef = useRef(true);
  useFocusEffect(
    useCallback(() => {
      void checkCurrent();
      if (firstFocusRef.current) {
        firstFocusRef.current = false;
        return;
      }
      if (state.kind !== 'idle') {
        return;
      }
      void refresh();
    }, [checkCurrent, refresh, state.kind])
  );

  const performEnd = useCallback(
    async (reason: 'Completed' | 'Cancelled') => {
      if (endRequestRef.current) {
        return;
      }
      endRequestRef.current = true;
      if (mountedRef.current) {
        setEndError(null);
      }
      try {
        await end(reason);
        if (mountedRef.current) {
          setPendingEnd(null);
        }
      } catch (endFailure) {
        if (mountedRef.current) {
          setEndError(
            isSessionError(endFailure)
              ? endFailure.message
              : 'Không kết thúc được phiên. Phiên vẫn đang chạy, vui lòng thử lại.'
          );
        }
      } finally {
        endRequestRef.current = false;
      }
    },
    [end]
  );

  const confirmEnd = useCallback((reason: 'Completed' | 'Cancelled') => {
    setEndError(null);
    setPendingEnd(reason);
  }, []);

  function restart() {
    dismissResult();
    setSelectedId(null);
    setEndError(null);
  }

  // Ask for notification permission the first time a session successfully starts
  // and the decision has never been recorded on this install. This never blocks
  // the start (the session is already running when it fires) and is skipped on
  // web, where a native cue is impossible and the overtime panel is the fallback.
  const maybeAskAlerts = useCallback(async () => {
    if (!alertsSupported()) {
      return;
    }
    try {
      const decision = await readSessionAlertDecision();
      if (decision === 'undecided' && mountedRef.current) {
        setAskAlerts(true);
      }
    } catch {
      // A failed decision read simply means we do not prompt this time.
    }
  }, []);

  async function resolveAlerts(allow: boolean) {
    setAskAlerts(false);
    // The guard reads a ref, not the `alertRequesting` state, because a double
    // tap runs both handlers before React has committed the first update.
    if (alertRequestRef.current) {
      return;
    }
    alertRequestRef.current = true;
    setAlertRequesting(true);
    try {
      if (allow) {
        await requestSessionAlertPermission();
      } else {
        await recordSessionAlertDeclined();
      }
    } finally {
      alertRequestRef.current = false;
      if (mountedRef.current) {
        setAlertRequesting(false);
      }
    }
  }

  // The permission prompt is mounted by each session branch below (running,
  // result, gone) instead of only the running one, so a prompt the user has not
  // answered is never dropped by a session transition, and the tab keeps it while
  // the user visits another screen. It stays behind the end-session dialog: while
  // that dialog is open this one is not mounted at all, so only one Modal is on
  // screen, and it re-surfaces once that dialog closes. The decision stays
  // `undecided` until it is answered, so a later start re-asks.
  const alertsPrompt =
    askAlerts && pendingEnd === null ? (
      <ConfirmDialog
        cancelLabel="Để sau"
        confirmLabel="Cho phép"
        loading={alertRequesting}
        message="Focus có thể gửi một thông báo khi phiên chạm mốc thời gian dự kiến, để bạn không bỏ lỡ khi đã rời ứng dụng. Bạn luôn có thể tắt trong phần cài đặt của hệ thống."
        onCancel={() => void resolveAlerts(false)}
        onConfirm={() => void resolveAlerts(true)}
        testIDPrefix="session-alerts-permission"
        title="Thông báo khi hết thời gian dự kiến?"
        visible
      />
    ) : null;

  if (state.kind === 'active') {
    return (
      <Screen
        eyebrow="Phiên đang chạy"
        subtitle="Một việc, một khoảng lặng, một nhịp đều."
        title="Tập trung"
      >
        <RecoveryNotice recovery={recovery} onRetry={() => void checkCurrent({ force: true })} />

        <LinearGradient
          colors={gradients.hero}
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={styles.activeHero}
        >
          <View style={styles.activeTop}>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>Đang tập trung</Text>
            </View>
            <Text numberOfLines={2} style={styles.activeTask} testID="session-active-title">
              {state.session.workItemTitle}
            </Text>
          </View>

          <SessionClock key={events.appState} session={state.session} />

          <PressableScale
            accessibilityRole="link"
            onPress={() =>
              router.push({
                pathname: '/session/[id]',
                params: { id: state.session.sessionId },
              })
            }
            scaleTo={0.97}
            style={styles.detailLink}
            testID="session-active-detail"
          >
            <Text style={styles.detailLinkText}>Chi tiết phiên</Text>
            <Ionicons color={colors.onDark} name="chevron-forward" size={14} />
          </PressableScale>
        </LinearGradient>

        <Card padding="xl" style={styles.controls}>
          <SectionHeader
            subtitle="Bạn quyết định khi nào dừng lại."
            title="Kết thúc phiên"
          />
          <Button
            disabled={isEnding}
            icon="checkmark-circle-outline"
            label="Hoàn thành"
            loading={isEnding}
            onPress={() => confirmEnd('Completed')}
            testID="session-complete"
          />
          <Button
            disabled={isEnding}
            icon="close-circle-outline"
            label="Hủy phiên"
            onPress={() => confirmEnd('Cancelled')}
            testID="session-cancel"
            variant="danger"
          />
          {endError && pendingEnd === null ? (
            <Text style={styles.error} testID="session-end-inline-error">
              {endError}
            </Text>
          ) : null}
        </Card>

        <ConfirmDialog
          cancelLabel="Không"
          confirmLabel={pendingEnd === 'Completed' ? 'Hoàn thành' : 'Hủy phiên'}
          destructive={pendingEnd === 'Cancelled'}
          error={endError}
          loading={isEnding}
          message={
            pendingEnd === 'Completed'
              ? 'Kết thúc phiên và ghi nhận thời gian đã tập trung? Phiên sẽ được lưu ở trạng thái hoàn thành.'
              : 'Hủy phiên này? Thời gian vẫn được ghi nhận nhưng phiên sẽ ở trạng thái đã hủy.'
          }
          onCancel={() => {
            if (!isEnding) {
              setPendingEnd(null);
            }
          }}
          onConfirm={() => {
            if (pendingEnd) {
              void performEnd(pendingEnd);
            }
          }}
          testIDPrefix="session-end"
          title={pendingEnd === 'Completed' ? 'Hoàn thành phiên' : 'Hủy phiên'}
          visible={pendingEnd !== null}
        />

        {alertsPrompt}
      </Screen>
    );
  }

  if (state.kind === 'result') {
    const completed = state.result.status === 'Completed';
    return (
      <Screen
        eyebrow="Kết quả phiên"
        subtitle="Một khoảng thời gian đã được ghi lại."
        title="Phiên đã khép lại"
      >
        <RecoveryNotice recovery={recovery} onRetry={() => void checkCurrent({ force: true })} />

        <Card padding="xl" style={styles.resultHero} tone="primary">
          <View style={[styles.resultCheck, !completed ? styles.resultCheckMuted : null]}>
            <Ionicons
              color={completed ? colors.primaryDeep : colors.onDark}
              name={completed ? 'checkmark' : 'close'}
              size={30}
            />
          </View>
          <Text style={styles.resultLabel}>Thời gian ghi nhận</Text>
          <Text style={styles.resultTime} testID="session-result-gross">
            {formatDuration(state.result.grossSeconds)}
          </Text>
          <Pill
            label={formatSessionStatus(state.result.status)}
            testID="session-result-status"
            tone="light"
          />
          <Text numberOfLines={2} style={styles.resultTask}>
            {state.result.workItemTitle}
          </Text>
        </Card>

        <Button
          icon="document-text-outline"
          label="Xem chi tiết phiên"
          onPress={() =>
            router.push({
              pathname: '/session/[id]',
              params: { id: state.result.sessionId },
            })
          }
          testID="session-result-detail"
        />
        <Button
          icon="refresh-outline"
          label="Bắt đầu phiên mới"
          onPress={restart}
          testID="session-new"
          variant="secondary"
        />
        {alertsPrompt}
      </Screen>
    );
  }

  if (state.kind === 'missing') {
    return (
      <Screen
        eyebrow="Phiên tập trung"
        subtitle="Có thể phiên đã được đóng ở một thiết bị khác."
        title="Không tìm thấy phiên"
      >
        <Card padding="xl" style={styles.centeredCard}>
          <IconBadge iconSize={26} name="compass-outline" size={58} tone="accentSoft" />
          <Text style={styles.missingTask}>{state.workItemTitle}</Text>
          <Text style={styles.missingMessage} testID="session-missing-message">
            {state.message}
          </Text>
        </Card>
        <Button
          icon="arrow-forward"
          label="Chọn công việc khác"
          onPress={restart}
          testID="session-missing-dismiss"
        />
        {alertsPrompt}
      </Screen>
    );
  }

  // Until the first current-session check has answered, the app does not know
  // whether a session is running. Showing the "pick a work item" flow here
  // would read as "there is no session", so say that the check is running
  // instead (a later re-check keeps the list, which is cached data, not a claim).
  // The `idle` case is defensive: it keeps the picker hidden even if a provider
  // still starts from `idle` before its first check begins. A failed first
  // check is reported as such instead of being hidden behind this screen.
  const pendingFirstCheck =
    !checkedOnce && (recovery.status === 'idle' || recovery.status === 'checking');
  if (pendingFirstCheck) {
    return (
      <Screen
        eyebrow="Phiên tập trung"
        subtitle="Chỉ mất một lát thôi."
        title="Đang kiểm tra phiên"
      >
        <Card padding="xl" style={styles.centeredCard}>
          <View style={styles.checkingOrb}>
            <ActivityIndicator color={colors.primary} testID="session-checking-indicator" />
          </View>
          <Text style={styles.checkingMessage} testID="session-checking-message">
            Đang kiểm tra phiên đang chạy…
          </Text>
          <Text style={styles.centeredHint}>
            Ứng dụng chưa biết bạn có phiên nào đang chạy hay không. Vui lòng đợi trong giây lát.
          </Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      eyebrow="Góc tập trung"
      subtitle="Chọn một việc đang mở, đặt thời lượng rồi để đồng hồ lo phần còn lại."
      title="Tập trung"
    >
      <RecoveryNotice recovery={recovery} onRetry={() => void checkCurrent({ force: true })} />

      <LinearGradient
        colors={gradients.warm}
        end={{ x: 1, y: 0.8 }}
        start={{ x: 0, y: 0 }}
        style={styles.idleHero}
      >
        <View style={styles.idleHeroCopy}>
          <Text style={styles.idleEyebrow}>Bắt đầu nhẹ nhàng</Text>
          <Text style={styles.idleTitle}>Sẵn sàng cho một phiên?</Text>
          <Text style={styles.idleText}>
            Chọn một công việc, đặt thời lượng và giữ cho sự chú ý ở lại thật lâu.
          </Text>
        </View>
        <View style={styles.idleArt}>
          <Ionicons color={colors.primary} name="timer-outline" size={36} />
        </View>
      </LinearGradient>

      <Card padding="md" style={styles.listCard}>
        <SectionHeader
          actionDisabled={loading || refreshing}
          actionLabel={refreshing ? 'Đang làm mới…' : 'Làm mới'}
          actionTestID="focus-items-refresh"
          onAction={() => void refresh()}
          subtitle="Những việc vẫn đang mở và sẵn sàng."
          title="Công việc đang mở"
        />

        {loading ? (
          <View style={styles.loadingBlock}>
            <ActivityIndicator color={colors.primary} testID="focus-items-loading" />
            <Text style={styles.mutedSmall}>Đang tải công việc…</Text>
          </View>
        ) : listError ? (
          <View style={styles.errorBlock}>
            <Text style={styles.error} testID="focus-items-error">
              {listError}
            </Text>
            <PressableScale onPress={reload} scaleTo={0.96} testID="focus-items-retry">
              <Text style={styles.linkText}>Thử lại</Text>
            </PressableScale>
          </View>
        ) : items.length === 0 ? (
          <EmptyState
            compact
            description="Tạo hoặc mở lại một công việc trước khi bắt đầu phiên."
            icon="leaf-outline"
            testID="focus-items-empty"
            title="Không có việc nào đang mở"
          />
        ) : (
          <View style={styles.itemList}>
            {items.map((item) => {
              const selected = item.id === selectedId;
              return (
                <PressableScale
                  key={item.id}
                  accessibilityLabel={`Chọn ${item.title}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedId(item.id)}
                  scaleTo={0.98}
                  style={[styles.itemRow, selected ? styles.itemRowSelected : null]}
                  testID={`focus-item-${item.id}`}
                >
                  <View style={[styles.radio, selected ? styles.radioSelected : null]}>
                    {selected ? (
                      <Ionicons color={colors.white} name="checkmark" size={13} />
                    ) : null}
                  </View>
                  <View style={styles.itemCopy}>
                    <Text numberOfLines={2} style={styles.itemTitle}>
                      {item.title}
                    </Text>
                    <Text style={styles.itemMeta}>
                      {workItemTypeLabel(item.type)} · {workItemStatusLabel(item.status)}
                    </Text>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        )}

        {hasMore && !loading ? (
          <PressableScale
            accessibilityState={{ disabled: loadingMore }}
            disabled={loadingMore}
            onPress={loadMore}
            scaleTo={0.97}
            style={styles.loadMore}
            testID="focus-load-more"
          >
            {loadingMore ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <>
                <Text style={styles.linkText}>Tải thêm</Text>
                <Ionicons color={colors.primary} name="chevron-down" size={14} />
              </>
            )}
          </PressableScale>
        ) : null}
      </Card>

      {selectedItem === null ? (
        <View style={styles.hintRow}>
          <Ionicons color={colors.primary} name="arrow-up-circle-outline" size={20} />
          <Text style={styles.hint}>Chọn một công việc để đặt thời lượng và bắt đầu.</Text>
        </View>
      ) : null}

      {selectedItem ? (
        <BottomSheet
          closeLabel="Đóng"
          closeTestID="focus-session-close"
          onClose={() => setSelectedId(null)}
          testID="focus-session-panel"
          title="Bắt đầu tập trung"
          visible
        >
          <View style={styles.sheetItem}>
            <IconBadge iconSize={18} name="play-circle-outline" size={40} tone="primarySoft" />
            <View style={styles.sheetItemCopy}>
              <Text style={styles.sheetEyebrow}>Công việc đã chọn</Text>
              <Text numberOfLines={2} style={styles.sheetItemTitle}>
                {selectedItem.title}
              </Text>
            </View>
          </View>
          <StartSessionPanel
            key={selectedItem.id}
            onStarted={() => {
              setSelectedId(null);
              void maybeAskAlerts();
            }}
            workItemId={selectedItem.id}
            workItemTitle={selectedItem.title}
          />
        </BottomSheet>
      ) : null}
    </Screen>
  );
}

function SessionClock({ session }: { session: ActiveFocusSession }) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  // One timer for the screen. Every tick recomputes from the server anchor
  // instead of decrementing a counter, so background time cannot drift it.
  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const timing = computeSessionTiming(session, nowMs);
  const progress = timing.isOvertime
    ? 1
    : timing.elapsedSeconds / Math.max(1, timing.totalSeconds);

  return (
    <View style={styles.clockWrap}>
      <ProgressRing
        accessibilityLabel={`Thời gian còn lại ${formatDuration(timing.remainingSeconds)}`}
        progress={progress}
        size={260}
        stroke={12}
        style={styles.ring}
        tone={timing.isOvertime ? 'accent' : 'light'}
        trackColor="rgba(255, 253, 248, 0.18)"
      >
        <Text style={styles.timer} testID="session-timer">
          {formatSessionTimer(timing)}
        </Text>
        <Text style={styles.timerCaption}>
          {timing.isOvertime ? 'đã vượt dự kiến' : 'còn lại'}
        </Text>
      </ProgressRing>

      <Text style={styles.elapsed} testID="session-elapsed">
        Đã trôi {formatDuration(timing.elapsedSeconds)} · Dự kiến{' '}
        {formatDuration(timing.totalSeconds)}
      </Text>

      {timing.isOvertime ? (
        <View style={styles.overtimePanel}>
          <Ionicons color={colors.accentText} name="flame-outline" size={18} />
          <Text style={styles.overtime} testID="session-overtime">
            Đã quá thời gian dự kiến {formatDuration(timing.overtimeSeconds)}. Máy chủ sẽ tự kết
            thúc phiên sau tối đa 2 giờ ân hạn và ghi nhận là đã hủy; bạn nên kết thúc chủ động.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

// A failed current-session check must never read as "no session": the user is
// told the check failed and can retry it explicitly.
function RecoveryNotice({
  recovery,
  onRetry,
}: {
  recovery: SessionRecovery;
  onRetry: () => void;
}) {
  if (recovery.status !== 'unavailable' && recovery.status !== 'conflict') {
    return null;
  }
  const failed = recovery.status === 'unavailable';
  return (
    <Card padding="md" style={styles.recovery} tone={failed ? 'accentSoft' : 'primarySoft'}>
      <IconBadge
        iconSize={18}
        name={failed ? 'cloud-offline-outline' : 'sync-outline'}
        size={40}
        tone="surface"
      />
      <View style={styles.recoveryCopy}>
        <Text style={styles.recoveryTitle} testID="session-recovery-title">
          {failed ? 'Không kiểm tra được phiên' : 'Phiên chưa đồng bộ'}
        </Text>
        <Text style={styles.recoveryMessage} testID="session-recovery-message">
          {recovery.message ??
            (failed
              ? 'Không kiểm tra được phiên đang chạy.'
              : 'Máy chủ và ứng dụng đang giữ phiên khác nhau.')}
        </Text>
      </View>
      <PressableScale onPress={onRetry} scaleTo={0.96} testID="session-recovery-retry">
        <Text style={styles.linkText}>Thử lại</Text>
      </PressableScale>
    </Card>
  );
}

const styles = StyleSheet.create({
  activeHero: {
    padding: spacing.lg,
    borderRadius: radius.xxl,
    alignItems: 'center',
    gap: spacing.md,
    overflow: 'hidden',
  },
  activeTop: {
    alignSelf: 'stretch',
    gap: spacing.xs,
  },
  livePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 253, 248, 0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  liveText: {
    color: colors.onDark,
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
  activeTask: {
    ...text.h2,
    color: colors.white,
  },
  clockWrap: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  ring: {
    marginVertical: spacing.xs,
  },
  timer: {
    color: colors.white,
    fontFamily: fonts.extrabold,
    fontSize: 56,
    lineHeight: 64,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  timerCaption: {
    color: colors.onDarkMuted,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    marginTop: -spacing.xs,
  },
  elapsed: {
    color: colors.onDarkMuted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  overtimePanel: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
  },
  overtime: {
    flex: 1,
    color: colors.accentText,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 18,
  },
  detailLink: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 253, 248, 0.3)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  detailLinkText: {
    color: colors.onDark,
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  controls: {
    gap: spacing.sm,
  },
  resultHero: {
    gap: spacing.xs,
    alignItems: 'center',
  },
  resultCheck: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  resultCheckMuted: {
    backgroundColor: 'rgba(255, 253, 248, 0.16)',
  },
  resultLabel: {
    ...text.caption,
    color: colors.onDarkMuted,
    textAlign: 'center',
  },
  resultTime: {
    color: colors.white,
    fontFamily: fonts.extrabold,
    fontSize: 50,
    lineHeight: 58,
    letterSpacing: -1.4,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  resultTask: {
    ...text.bodyMedium,
    color: colors.onDark,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  centeredCard: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  missingTask: {
    ...text.h3,
    textAlign: 'center',
  },
  missingMessage: {
    ...text.body,
    color: colors.muted,
    textAlign: 'center',
  },
  checkingOrb: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkingMessage: {
    ...text.h3,
    textAlign: 'center',
  },
  centeredHint: {
    ...text.small,
    textAlign: 'center',
    maxWidth: 320,
  },
  idleHero: {
    minHeight: 152,
    padding: spacing.lg,
    borderRadius: radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    overflow: 'hidden',
  },
  idleHeroCopy: {
    flex: 1,
    gap: spacing.xxs,
  },
  idleEyebrow: {
    ...text.caption,
    color: colors.primary,
  },
  idleTitle: {
    ...text.h2,
  },
  idleText: {
    ...text.small,
    marginTop: 2,
  },
  idleArt: {
    width: 66,
    height: 66,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 253, 248, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(46, 90, 67, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '6deg' }],
  },
  listCard: {
    gap: spacing.sm,
  },
  loadingBlock: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xl,
  },
  mutedSmall: {
    ...text.small,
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
  itemList: {
    gap: spacing.xs,
  },
  itemRow: {
    minHeight: 62,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  itemRowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  itemCopy: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  itemTitle: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  itemMeta: {
    ...text.small,
    fontSize: 12,
    lineHeight: 16,
  },
  loadMore: {
    minHeight: 44,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  sheetItemCopy: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  sheetEyebrow: {
    ...text.caption,
    color: colors.primary,
  },
  sheetItemTitle: {
    ...text.h3,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  hint: {
    ...text.small,
    flex: 1,
  },
  recovery: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  recoveryCopy: {
    flex: 1,
    gap: 1,
  },
  recoveryTitle: {
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  recoveryMessage: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
});
