import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { WelcomeScene } from '@/components/auth/WelcomeScene';
import { Screen } from '@/components/layout/Screen';
import { StartSessionPanel } from '@/components/sessions/StartSessionPanel';
import FocusMonthScene from '@/components/focus/FocusMonthScene';
import { SessionScoring } from '@/components/sessions/SessionScoring';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IconBadge } from '@/components/ui/IconBadge';
import { Pill } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { SafeAreaInsetsContext, SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '@/theme/theme-context';
import type { WorkItemDetail } from '@/core/api/types';
import {
  useSession,
  useSessionClock,
  type ActiveFocusSession,
  type SessionPauseState,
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
import { getWorkItemDetail, type WorkItemFilters } from '@/services/work-items-service';
import { workItemTypeLabel } from '@/services/work-item-options';
import {
  computeSessionTiming,
  formatDuration,
  formatSessionStatus,
  formatSessionTimer,
  MAX_SESSION_PAUSE_SECONDS,
} from '@/services/session-time';
import {
  colors,
  fonts,
  layout,
  radius,
  spacing,
  text,
} from '@/theme/tokens';

// The focus tab only starts sessions on items that are still Open.
const FOCUS_FILTERS: WorkItemFilters = { status: 'Open', type: null };

export default function FocusScreen() {
  const { colors: palette } = useAppTheme();
  const { height, width, fontScale } = useWindowDimensions();
  const {
    state,
    isStarting,
    isEnding,
    pauseState,
    end,
    pause,
    resumePause,
    dismissResult,
    recovery,
    checkedOnce,
    checkCurrent,
  } = useSession();
  const router = useRouter();
  const [selection, setSelection] = useState<WorkItemDetail | null>(null);
  const [verified, setVerified] = useState<{
    items: WorkItemDetail[];
    id: string;
    item: WorkItemDetail | null;
  } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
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

  const openItems = items.filter((item) => item.status === 'Open');
  // Refocusing replaces the list with page one. Keep an explicit choice and
  // the duration panel mounted, but never start from the stale display copy.
  const listed = selection ? openItems.find(item => item.id === selection.id) : openItems[0];
  const missingId = !listed && selection && hasMore && !loading && !refreshing && !listError
    && state.kind === 'idle' ? selection.id : null;
  const checked = verified?.items === items && verified.id === missingId ? verified : null;
  const selectedItem = listed ?? checked?.item ?? selection;
  const unconfirmed = !listed && !checked?.item;
  const pickerItems = checked?.item ? [checked.item, ...openItems] : openItems;

  useEffect(() => {
    if (!missingId) return;
    const controller = new AbortController();
    const finish = (item: WorkItemDetail | null) => {
      if (!controller.signal.aborted) setVerified({ items, id: missingId, item });
    };
    getWorkItemDetail(missingId, controller.signal).then(
      item => finish(item.id === missingId && item.status === 'Open' ? item : null),
      () => finish(null)
    );
    return () => controller.abort();
  }, [items, missingId]);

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
    setPickerOpen(false);
    setSelection(null);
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
        message="Focus sẽ báo một lần khi phiên chạm mốc mục tiêu để bạn không lỡ nhịp khi rời ứng dụng."
        onCancel={() => void resolveAlerts(false)}
        onConfirm={() => void resolveAlerts(true)}
        testIDPrefix="session-alerts-permission"
        title="Nhắc nhẹ khi đủ giờ?"
        visible
      />
    ) : null;

  if (state.kind === 'active') {
    const { session } = state;
    const isPaused = Boolean(pauseState?.isPaused);
    const pauseExhausted = (pauseState?.accumulatedPausedMs ?? 0) >= MAX_SESSION_PAUSE_SECONDS * 1000;
    return (
      <SafeAreaView style={[styles.activeScreen, { backgroundColor: palette.background }]}>
        <View style={styles.activeContent}>
          <ScrollView contentContainerStyle={styles.activeScroll} showsVerticalScrollIndicator={false}>
            <RecoveryNotice recovery={recovery} onRetry={() => void checkCurrent({ force: true })} />
            <SessionClock pauseState={pauseState} session={session} />
          </ScrollView>
          <View style={styles.controls}>
            <PressableScale
              accessibilityLabel="Kết thúc phiên"
              accessibilityState={{ disabled: isEnding, busy: isEnding }}
              disabled={isEnding}
              onPress={() => confirmEnd('Completed')}
              style={[styles.action, styles.complete, { backgroundColor: palette.action }]}
              testID="session-complete"
            >
              {isEnding ? <ActivityIndicator color={colors.white} /> : null}
              <Text style={styles.completeLabel}>Kết thúc</Text>
            </PressableScale>
            <View style={styles.secondaryActions}>
              <PressableScale
                accessibilityLabel={isPaused ? 'Tiếp tục phiên' : 'Tạm dừng phiên'}
                accessibilityState={{ disabled: isEnding || (!isPaused && pauseExhausted) }}
                disabled={isEnding || (!isPaused && pauseExhausted)}
                onPress={() => {
                  if (isPaused) {
                    resumePause?.();
                  } else {
                    pause?.();
                  }
                }}
                style={[styles.action, styles.secondary, (!isPaused && pauseExhausted) && styles.disabledAction]}
                testID={isPaused ? 'session-resume' : 'session-pause'}
              >
                <Ionicons
                  color={isPaused ? palette.warm : palette.muted}
                  name={isPaused ? 'play-circle-outline' : 'pause-circle-outline'}
                  size={18}
                />
                <Text style={[styles.actionLabel, { color: isPaused ? palette.warmText : palette.muted }]}>
                  {isPaused ? 'Tiếp tục' : pauseExhausted ? 'Hết lượt tạm dừng' : 'Tạm dừng'}
                </Text>
              </PressableScale>
              <PressableScale
                accessibilityLabel="Hủy phiên"
                accessibilityState={{ disabled: isEnding }}
                disabled={isEnding}
                onPress={() => confirmEnd('Cancelled')}
                style={[styles.action, styles.secondary]}
                testID="session-cancel"
              >
                <Ionicons color={palette.danger} name="close-circle-outline" size={18} style={styles.cancelIcon} />
                <Text style={[styles.actionLabel, { color: palette.muted }]}>Hủy phiên</Text>
              </PressableScale>
            </View>
          </View>
          {endError && pendingEnd === null ? (
            <Text style={[styles.error, styles.endError, { color: palette.danger }]} testID="session-end-inline-error">
              {endError}
            </Text>
          ) : null}
        </View>

        <ConfirmDialog
          cancelLabel={pendingEnd === 'Completed' ? 'Tiếp tục' : 'Giữ phiên'}
          confirmLabel={pendingEnd === 'Completed' ? 'Hoàn thành' : 'Hủy phiên'}
          destructive={pendingEnd === 'Cancelled'}
          error={endError}
          loading={isEnding}
          message={
            pendingEnd === 'Completed'
              ? 'Ghi nhận khoảng thời gian vừa tập trung và lưu kết quả vào Vườn tháng này.'
              : 'Thời gian vẫn được lưu lại, nhưng phiên đã hủy sẽ không thêm lá xanh cho cây tháng.'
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
          title={pendingEnd === 'Completed' ? 'Kết thúc phiên nhé?' : 'Dừng phiên này?'}
          visible={pendingEnd !== null}
        />

        {alertsPrompt}
      </SafeAreaView>
    );
  }

  if (state.kind === 'result') {
    const completed = state.result.status === 'Completed';
    return (
      <Screen
        subtitle="Một khoảng thời gian đã được ghi lại."
        title="Phiên đã khép lại"
      >
        <RecoveryNotice recovery={recovery} onRetry={() => void checkCurrent({ force: true })} />

        <Card
          padding="xl"
          style={[
            styles.resultHero,
            {
              backgroundColor: palette.surface,
              borderColor: completed ? palette.warmBorder : palette.border,
            },
          ]}
        >
          <View
            style={[
              styles.resultCheck,
              { backgroundColor: completed ? palette.warmSoft : palette.surfaceMuted },
            ]}
          >
            <Ionicons
              color={completed ? palette.warm : palette.muted}
              name={completed ? 'leaf' : 'close'}
              size={28}
            />
          </View>
          <Text style={[styles.resultLabel, { color: palette.muted }]}>Thời gian ghi nhận</Text>
          <Text style={[styles.resultTime, { color: palette.text }]} testID="session-result-gross">
            {formatDuration(state.result.grossSeconds)}
          </Text>
          <Pill
            label={formatSessionStatus(state.result.status)}
            testID="session-result-status"
            tone={completed ? 'accent' : 'muted'}
          />
          <Text numberOfLines={2} style={[styles.resultTask, { color: palette.text }]}>
            {state.result.workItemTitle}
          </Text>
          {completed ? (
            <Text style={[styles.resultReward, { color: palette.warmText }]} testID="session-result-reward">
              {state.result.scoringStatus === 'Scored' && (state.result.creditedSeconds ?? 0) === 0
                ? 'Phiên chưa đủ ngưỡng tính điểm lá, nhưng đã được lưu vào lịch sử.'
                : 'Một chiếc lá mới đã được ghi vào Vườn tháng này.'}
            </Text>
          ) : null}
        </Card>

        <SessionScoring collapsible data={state.result} />

        {completed ? (
          <Button
            icon="leaf-outline"
            label="Xem trong Vườn"
            onPress={() => router.navigate('/(tabs)/garden')}
            testID="session-result-garden"
          />
        ) : null}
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
          variant={completed ? 'secondary' : 'primary'}
        />
        <Button
          icon="refresh-outline"
          label="Bắt đầu phiên mới"
          onPress={restart}
          testID="session-new"
          variant="ghost"
        />
        {alertsPrompt}
      </Screen>
    );
  }

  if (state.kind === 'missing') {
    return (
      <Screen
        subtitle="Có thể phiên đã được đóng ở một thiết bị khác."
        title="Không tìm thấy phiên"
      >
        <Card padding="xl" style={styles.centeredCard}>
          <IconBadge iconSize={26} name="compass-outline" size={58} tone="accentSoft" />
          <Text style={[styles.missingTask, { color: palette.text }]}>{state.workItemTitle}</Text>
          <Text style={[styles.missingMessage, { color: palette.muted }]} testID="session-missing-message">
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
        subtitle="Chỉ mất một lát thôi."
        title="Đang kiểm tra phiên"
      >
        <Card padding="xl" style={styles.centeredCard}>
          <View style={[styles.checkingOrb, { backgroundColor: palette.primarySoft }]}>
            <ActivityIndicator color={palette.primary} testID="session-checking-indicator" />
          </View>
          <Text style={[styles.checkingMessage, { color: palette.text }]} testID="session-checking-message">
            Đang kiểm tra phiên đang chạy…
          </Text>
          <Text style={[styles.centeredHint, { color: palette.muted }]}>
            Ứng dụng chưa biết bạn có phiên nào đang chạy hay không. Vui lòng đợi trong giây lát.
          </Text>
        </Card>
      </Screen>
    );
  }

  const compact = height < 700 || width / fontScale < 355;
  const sceneHeight = Math.max(144, Math.min(height - (compact ? 386 : 432), width * 1.04, 480));
  const createItem = () => {
    setPickerOpen(false);
    router.push('/tasks/new');
  };
  const retryList = listError ? (
    <View style={styles.notice}>
      <Text accessibilityRole="alert" style={[text.body, { color: palette.danger }]} testID="focus-items-error">
        {listError}
      </Text>
      <Button
        label="Thử lại"
        onPress={() => selectedItem ? void refresh() : reload()}
        loading={refreshing}
        testID="focus-items-retry"
        variant="secondary"
      />
    </View>
  ) : null;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: palette.background }}
    >
      <ScrollView contentContainerStyle={styles.prep} showsVerticalScrollIndicator={false}>
        <View style={{ height: sceneHeight }}>
          <WelcomeScene />
        </View>
        <View style={[styles.prepBody, compact && styles.prepCompact]}>
          <RecoveryNotice recovery={recovery} onRetry={() => void checkCurrent({ force: true })} />
          {loading ? (
            <View style={styles.loadingBlock}>
              <ActivityIndicator color={palette.primary} testID="focus-items-loading" />
              <Text style={[text.body, { color: palette.muted }]}>Đang tải công việc…</Text>
            </View>
          ) : selectedItem ? (
            <>
              {!pickerOpen ? retryList : null}
              <PressableScale
                accessibilityLabel={`Đổi công việc, ${selectedItem.title}, ${workItemTypeLabel(selectedItem.type)}`}
                accessibilityState={{ disabled: isStarting }}
                disabled={isStarting}
                onPress={() => setPickerOpen(true)}
                style={[styles.itemButton, { backgroundColor: palette.surfaceMuted }]}
                testID="focus-select-item"
              >
                <View style={styles.itemType}>
                  <Ionicons color={palette.warm} name="briefcase-outline" size={16} />
                  <Text style={[text.smallMedium, { color: palette.primaryDeep }]}>
                    {workItemTypeLabel(selectedItem.type)}
                  </Text>
                </View>
                <View style={styles.itemHeading}>
                  <Text
                    numberOfLines={2}
                    style={[compact ? text.h3 : text.h2, styles.itemTitle, { color: palette.text }]}
                  >
                    {selectedItem.title}
                  </Text>
                  <Ionicons color={palette.muted} name="chevron-forward" size={18} />
                </View>
                {selectedItem.description?.trim() ? (
                  <Text numberOfLines={2} style={[text.small, { color: palette.muted }]}>
                    {selectedItem.description}
                  </Text>
                ) : null}
              </PressableScale>
              {unconfirmed && !listError && !refreshing ? (
                <Text accessibilityRole="alert" style={[text.body, { color: palette.muted }]}>
                  {missingId && !checked
                    ? 'Đang kiểm tra công việc đã chọn…'
                    : 'Không xác nhận được công việc còn mở. Hãy chọn lại công việc.'}
                </Text>
              ) : null}
              <StartSessionPanel
                disabled={refreshing || !!listError || unconfirmed}
                onStarted={() => {
                  setPickerOpen(false);
                  setSelection(null);
                  void maybeAskAlerts();
                }}
                workItemId={selectedItem.id}
                workItemTitle={selectedItem.title}
              />
            </>
          ) : retryList ?? (
            <View style={styles.empty} testID="focus-items-empty">
              <Text accessibilityRole="header" style={[text.h2, { color: palette.text }]}>
                Chưa có công việc đang mở
              </Text>
              <Button icon="add" label="Tạo công việc" onPress={createItem} style={styles.createItem} />
              <Button
                icon="refresh-outline"
                label="Làm mới"
                loading={refreshing}
                onPress={() => void refresh()}
                testID="focus-items-refresh"
                variant="ghost"
              />
            </View>
          )}
        </View>
      </ScrollView>

      {pickerOpen && selectedItem ? (
        <BottomSheet
          closeTestID="focus-items-close"
          onClose={() => setPickerOpen(false)}
          testID="focus-items-sheet"
          title="Chọn công việc"
          visible
        >
          {retryList}
          <View accessibilityRole="radiogroup">
            {pickerItems.map((item) => {
              const checked = item.id === selectedItem.id;
              return (
                <PressableScale
                  key={item.id}
                  accessibilityLabel={`Chọn ${item.title}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked }}
                  onPress={() => {
                    setSelection(item);
                    setPickerOpen(false);
                  }}
                  style={[styles.itemRow, { borderBottomColor: palette.border }]}
                  testID={`focus-item-${item.id}`}
                >
                  <View style={styles.itemCopy}>
                    <Text numberOfLines={2} style={[text.h3, { color: palette.text }]}>{item.title}</Text>
                    <Text style={[text.small, { color: palette.muted }]}>{workItemTypeLabel(item.type)}</Text>
                  </View>
                  <Ionicons
                    color={checked ? palette.primary : palette.muted}
                    name={checked ? 'radio-button-on-outline' : 'radio-button-off-outline'}
                    size={24}
                  />
                </PressableScale>
              );
            })}
          </View>
          {hasMore ? (
            <Button
              disabled={refreshing || !!listError}
              label="Tải thêm"
              loading={loadingMore}
              onPress={() => void loadMore()}
              testID="focus-load-more"
              variant="secondary"
            />
          ) : null}
          <Button icon="add" label="Tạo công việc" onPress={createItem} variant="secondary" />
          <Button
            icon="refresh-outline"
            label="Làm mới"
            loading={refreshing}
            onPress={() => void refresh()}
            testID="focus-items-refresh"
            variant="ghost"
          />
        </BottomSheet>
      ) : null}
    </SafeAreaView>
  );
}

const TIMER_MODE_STORAGE_KEY = 'focus.timerMode.v1';

function SessionClock({
  session,
  pauseState,
}: {
  session: ActiveFocusSession;
  pauseState?: SessionPauseState;
}) {
  const nowMs = useSessionClock();
  const router = useRouter();
  const { colors: palette } = useAppTheme();
  const { height: windowHeight, width, fontScale } = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext);
  const [timerMode, setTimerMode] = useState<'elapsed' | 'remaining'>('elapsed');
  const timerTouchedRef = useRef(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(TIMER_MODE_STORAGE_KEY)
      .then((stored) => {
        if (active && !timerTouchedRef.current && (stored === 'elapsed' || stored === 'remaining')) {
          setTimerMode(stored);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const height = windowHeight - (insets?.top ?? 0) - (insets?.bottom ?? 0);
  const compact = height < 700 || width / fontScale < 355;
  const clockFirst = height < 530 || fontScale > 1.25;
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
  const pausedSeconds = Math.floor(livePausedMs / 1000);
  const remainingPauseSeconds = Math.max(0, MAX_SESSION_PAUSE_SECONDS - pausedSeconds);
  const timing = computeSessionTiming(session, nowMs, pausedSeconds);
  const validDuration = Number.isSafeInteger(session.plannedSeconds) && session.plannedSeconds > 0;
  const overtime = validDuration && timing.isOvertime;
  const progress = validDuration ? Math.min(1, timing.elapsedSeconds / timing.totalSeconds) : 0;
  const elapsed = formatDuration(timing.elapsedSeconds);
  const displayedClock =
    timerMode === 'remaining' && validDuration ? formatSessionTimer(timing) : elapsed;
  const target = !validDuration ? '--:--' : timing.totalSeconds % 60 === 0
    ? `${timing.totalSeconds / 60} phút` : formatDuration(timing.totalSeconds);
  const reached = validDuration && !timing.remainingSeconds;
  const sceneHeight = Math.round(Math.max(220, Math.min(width * 1.32,
    height - (compact ? 280 : 340) - (overtime ? 88 : 0))));

  const scene = (
    <FocusMonthScene
      key="month"
      sceneHeight={sceneHeight}
      sessionId={session.sessionId}
      minute={Math.floor((nowMs + session.clockOffsetMs) / 60_000)}
      progress={Number.isFinite(progress) ? progress : 0}
      progressLabel={validDuration ? `đã trôi ${elapsed}, mục tiêu ${target}` : 'chưa có thời lượng dự kiến hợp lệ'}
    />
  );
  return (
    <View style={styles.clockContent}>
      {!clockFirst ? scene : null}
      <View style={[styles.clockWrap, clockFirst && styles.clockFirst]}>
        <Text
          numberOfLines={2}
          style={[styles.activeTask, { color: palette.text }, clockFirst && styles.insetTask]}
          testID="session-active-title"
        >
          {session.workItemTitle}
        </Text>
        <PressableScale
          accessibilityHint="Chạm để đổi giữa đếm tăng và đếm ngược"
          accessibilityLabel={
            timerMode === 'remaining' && validDuration
              ? `Còn lại ${displayedClock}`
              : `Đã trôi ${elapsed}`
          }
          accessibilityRole="button"
          onPress={() => {
            timerTouchedRef.current = true;
            setTimerMode((m) => {
              const next = m === 'elapsed' ? 'remaining' : 'elapsed';
              void AsyncStorage.setItem(TIMER_MODE_STORAGE_KEY, next).catch(() => {});
              return next;
            });
          }}
          scaleTo={0.98}
          testID="session-timer-toggle"
        >
          <Text
            accessibilityLabel={
              timerMode === 'remaining' && validDuration
                ? `Còn lại ${displayedClock}`
                : `Đã trôi ${elapsed}`
            }
            adjustsFontSizeToFit
            numberOfLines={1}
            style={[styles.timer, compact && styles.compactTimer, { color: palette.text }]}
            testID="session-timer"
          >
            {displayedClock}
          </Text>
        </PressableScale>
        <Text style={[styles.elapsed, { color: palette.muted }]} testID="session-elapsed">
          {reached ? 'Đã đủ' : 'Mục tiêu'} {target}
        </Text>
        {validDuration ? (
          <Text style={[styles.timerHint, { color: palette.muted }]}>
            {timerMode === 'elapsed' ? 'Chạm đồng hồ để đếm ngược' : 'Chạm đồng hồ để đếm tăng'}
          </Text>
        ) : null}
        {pauseState?.isPaused ? (
          <View
            style={[styles.pauseBadge, { backgroundColor: palette.warmSoft, borderColor: palette.warmBorder }]}
            testID="session-pause-status"
          >
            <Ionicons color={palette.warmText} name="pause-circle" size={14} />
            <Text style={[styles.pauseBadgeText, { color: palette.warmText }]}>
              Đang tạm dừng · còn {formatDuration(remainingPauseSeconds)}
            </Text>
          </View>
        ) : null}
        <View style={[styles.progressTrack, { backgroundColor: palette.surfaceMuted }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: reached ? palette.warm : palette.primary,
              },
            ]}
          />
        </View>
        {overtime ? (
          <View style={[styles.overtimePanel, { backgroundColor: palette.warmSoft, borderColor: palette.warmBorder }]}>
            <Ionicons color={palette.warmText} name="time-outline" size={18} />
            <Text style={[styles.overtime, { color: palette.warmText }]} testID="session-overtime">
              Đã quá mục tiêu {formatDuration(timing.overtimeSeconds)}. Sau tối đa 2 giờ nữa phiên sẽ
              tự đóng ở trạng thái đã hủy — bạn nên kết thúc chủ động.
            </Text>
          </View>
        ) : null}
      </View>
      {clockFirst ? scene : null}
      <PressableScale
        accessibilityLabel="Thu gọn phiên"
        accessibilityHint="Về Công việc, đồng hồ vẫn chạy"
        onPress={() => router.navigate('/(tabs)/tasks')}
        style={styles.collapse}
        testID="session-collapse"
      >
        <Ionicons color={clockFirst ? palette.text : colors.white} name="chevron-down" size={22} />
      </PressableScale>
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
  const { colors: palette } = useAppTheme();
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
        <Text style={[styles.recoveryTitle, { color: palette.text }]} testID="session-recovery-title">
          {failed ? 'Không kiểm tra được phiên' : 'Phiên chưa đồng bộ'}
        </Text>
        <Text style={[styles.recoveryMessage, { color: palette.muted }]} testID="session-recovery-message">
          {recovery.message ??
            (failed
              ? 'Không kiểm tra được phiên đang chạy.'
              : 'Máy chủ và ứng dụng đang giữ phiên khác nhau.')}
        </Text>
      </View>
      <PressableScale onPress={onRetry} scaleTo={0.96} testID="session-recovery-retry">
        <Text style={[styles.linkText, { color: palette.primary }]}>Thử lại</Text>
      </PressableScale>
    </Card>
  );
}

const styles = StyleSheet.create({
  activeScreen: { flex: 1 },
  activeContent: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingBottom: spacing.sm,
  },
  activeScroll: { flexGrow: 1 },
  clockContent: { flexGrow: 1 },
  clockWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  clockFirst: { paddingTop: spacing.lg },
  insetTask: { paddingHorizontal: spacing.xxl },
  collapse: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(7, 17, 32, 0.48)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timer: {
    fontFamily: fonts.bold,
    fontSize: 72,
    lineHeight: 84,
    letterSpacing: -1.5,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  compactTimer: { fontSize: 56, lineHeight: 66 },
  elapsed: { ...text.smallMedium, fontSize: 15, textAlign: 'center', fontVariant: ['tabular-nums'] },
  timerHint: {
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 2,
    opacity: 0.85,
  },
  progressTrack: {
    width: '100%',
    maxWidth: 180,
    height: 3,
    borderRadius: radius.pill,
    alignSelf: 'center',
    marginTop: spacing.xs,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  activeTask: { ...text.h2, textAlign: 'center', marginBottom: spacing.xxs },
  controls: { paddingHorizontal: spacing.md, gap: spacing.xs },
  action: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
  },
  complete: {
    minHeight: 54,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  completeLabel: { fontFamily: fonts.semibold, fontSize: 18, color: colors.white, flexShrink: 1 },
  secondaryActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  secondary: { flex: 1 },
  disabledAction: { opacity: 0.45 },
  pauseBadge: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    marginTop: spacing.xs,
  },
  pauseBadgeText: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  resultReward: {
    ...text.smallMedium,
    textAlign: 'center',
    marginTop: spacing.xxs,
  },
  cancelIcon: { opacity: 0.85 },
  actionLabel: { ...text.smallMedium, flexShrink: 1 },
  endError: { marginHorizontal: spacing.lg, marginTop: spacing.sm },
  overtimePanel: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    padding: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  overtime: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 18,
  },
  resultHero: {
    gap: spacing.xs,
    alignItems: 'center',
  },
  resultCheck: {
    width: 58,
    height: 58,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  resultLabel: {
    ...text.smallMedium,
    textAlign: 'center',
  },
  resultTime: {
    fontFamily: fonts.bold,
    fontSize: 46,
    lineHeight: 54,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  resultTask: {
    ...text.bodyMedium,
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
    textAlign: 'center',
  },
  checkingOrb: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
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
  prep: {
    flexGrow: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  prepBody: {
    flexGrow: 1,
    padding: layout.screenPadding,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
    justifyContent: 'space-evenly',
  },
  prepCompact: { paddingVertical: spacing.sm, gap: spacing.sm },
  itemButton: {
    gap: spacing.xs,
    minHeight: 56,
    padding: spacing.md,
    borderRadius: 20,
  },
  itemType: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  itemHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  itemTitle: { flex: 1 },
  empty: { gap: spacing.md },
  createItem: { minHeight: 56, borderRadius: 12 },
  loadingBlock: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xl },
  notice: { gap: spacing.sm },
  error: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  linkText: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    paddingVertical: spacing.xs,
  },
  itemRow: {
    minHeight: 64,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemCopy: { flex: 1, gap: spacing.xxs },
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
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  recoveryMessage: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
  },
});
