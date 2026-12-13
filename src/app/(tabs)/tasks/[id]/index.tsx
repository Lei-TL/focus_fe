import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { StartSessionPanel } from '@/components/sessions/StartSessionPanel';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { IconBadge } from '@/components/ui/IconBadge';
import type { IoniconName } from '@/components/ui/icons';
import { Pill } from '@/components/ui/Pill';
import { PressableScale } from '@/components/ui/PressableScale';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { workItemTypeIcon } from '@/components/work-items/work-item-visuals';
import type { WorkItemDetail, WorkItemStatus } from '@/core/api/types';
import { useSession } from '@/context/session-context';
import { useDependencyItems } from '@/hooks/use-dependency-items';
import { useWorkItemDetail } from '@/hooks/use-work-item-detail';
import { formatDeadline, formatEstimate } from '@/services/work-item-format';
import {
  workItemStatusLabel,
  workItemStatusOptions,
  workItemTypeLabel,
} from '@/services/work-item-options';
import { isAbortedRequest, toWorkItemError } from '@/services/work-item-error';
import {
  addWorkItemDependency,
  changeWorkItemStatus,
  deleteWorkItem,
  loadAllWorkItems,
  removeWorkItemDependency,
} from '@/services/work-items-service';
import { useAppTheme } from '@/theme/theme-context';
import {
  darkColors,
  fonts,
  gradients,
  lightColors,
  lightGradients,
  radius,
  spacing,
  text,
  type AppColors,
} from '@/theme/tokens';

function useDetailTheme() {
  const { colors } = useAppTheme();
  return { colors, styles: colors === lightColors ? lightStyles : darkStyles };
}

export default function WorkItemDetailScreen() {
  const { colors, styles } = useDetailTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { detail, loading, error, refresh, applyWorkItem } = useWorkItemDetail(id);
  const dependencyItems = useDependencyItems(detail?.dependsOnWorkItemIds ?? []);
  const { latestSessionByWorkItem } = useSession();

  const [actionError, setActionError] = useState<string | null>(null);
  const [statusSaving, setStatusSaving] = useState<WorkItemStatus | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [candidates, setCandidates] = useState<WorkItemDetail[] | null>(null);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [candidatesError, setCandidatesError] = useState<string | null>(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [dependencySaving, setDependencySaving] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const candidatesControllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      candidatesControllerRef.current?.abort();
    };
  }, []);

  const refreshDetail = useCallback(
    async (failureMessage: string) => {
      const ok = await refresh();
      if (!mountedRef.current) {
        return ok;
      }
      setRefreshError(ok ? null : failureMessage);
      return ok;
    },
    [refresh]
  );

  const firstFocusRef = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocusRef.current) {
        firstFocusRef.current = false;
        return;
      }
      void refreshDetail('Không tải lại được công việc. Vui lòng thử lại.');
    }, [refreshDetail])
  );

  const loadCandidates = useCallback(async () => {
    candidatesControllerRef.current?.abort();
    const controller = new AbortController();
    candidatesControllerRef.current = controller;
    setCandidatesLoading(true);
    setCandidatesError(null);
    try {
      const all = await loadAllWorkItems(controller.signal);
      if (!controller.signal.aborted) {
        setCandidates(all);
      }
    } catch (loadError) {
      if (!controller.signal.aborted && !isAbortedRequest(loadError)) {
        setCandidatesError(toWorkItemError(loadError, 'list').message);
      }
    } finally {
      if (!controller.signal.aborted) {
        setCandidatesLoading(false);
      }
    }
  }, []);

  function openPicker() {
    setPickerOpen(true);
    setPickerError(null);
    if (!candidates) {
      void loadCandidates();
    }
  }

  async function changeStatus(status: WorkItemStatus) {
    if (!detail || statusSaving) {
      return;
    }
    setStatusSaving(status);
    setActionError(null);
    try {
      const updated = await changeWorkItemStatus(detail.id, status);
      applyWorkItem(updated);
    } catch (statusError) {
      setActionError(toWorkItemError(statusError, 'status').message);
    } finally {
      setStatusSaving(null);
    }
  }

  async function removeDependency(dependsOnWorkItemId: string) {
    if (!detail || removingId) {
      return;
    }
    setRemovingId(dependsOnWorkItemId);
    setActionError(null);
    try {
      await removeWorkItemDependency(detail.id, dependsOnWorkItemId);
      await refreshDetail(
        'Đã xóa phụ thuộc nhưng chưa tải lại được chi tiết. Vui lòng thử lại.'
      );
    } catch (removeError) {
      setActionError(toWorkItemError(removeError, 'removeDependency').message);
    } finally {
      setRemovingId(null);
    }
  }

  async function addDependency(dependsOnWorkItemId: string) {
    if (!detail || dependencySaving) {
      return;
    }
    setDependencySaving(dependsOnWorkItemId);
    setPickerError(null);
    try {
      await addWorkItemDependency(detail.id, dependsOnWorkItemId);
      setPickerOpen(false);
      await refreshDetail(
        'Đã thêm phụ thuộc nhưng chưa tải lại được chi tiết. Vui lòng thử lại.'
      );
    } catch (addError) {
      setPickerError(toWorkItemError(addError, 'addDependency').message);
    } finally {
      setDependencySaving(null);
    }
  }

  async function performDelete() {
    if (!detail || deleting) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteWorkItem(detail.id);
      setDeleting(false);
      setDeleteDialogOpen(false);
      router.back();
    } catch (deleteFailure) {
      setDeleteError(toWorkItemError(deleteFailure, 'delete').message);
      setDeleting(false);
    }
  }

  function confirmDelete() {
    if (!detail) {
      return;
    }
    setDeleteError(null);
    setDeleteDialogOpen(true);
  }

  if (loading && !detail) {
    return (
      <Screen
        eyebrow="Công việc"
        onBack={() => router.back()}
        backTestID="work-item-detail-back"
        title="Chi tiết"
      >
        <Card padding="xl" style={styles.centeredCard}>
          <ActivityIndicator color={colors.primary} testID="work-item-detail-loading" />
          <Text style={styles.mutedText}>Đang tải công việc…</Text>
        </Card>
      </Screen>
    );
  }

  if (!detail) {
    return (
      <Screen
        eyebrow="Công việc"
        onBack={() => router.back()}
        backTestID="work-item-detail-back"
        title="Không tìm thấy"
      >
        <Card padding="xl" style={styles.centeredCard}>
          <IconBadge iconSize={26} name="alert-circle-outline" size={56} tone="accentSoft" />
          <Text style={styles.error} testID="work-item-detail-error">
            {error?.message ?? 'Không tìm thấy công việc.'}
          </Text>
          <Button
            icon="refresh-outline"
            label="Thử lại"
            onPress={() => void refresh()}
            testID="work-item-detail-retry"
          />
          <PressableScale
            onPress={() => router.back()}
            scaleTo={0.97}
            testID="work-item-detail-back-link"
          >
            <Text style={styles.linkText}>Quay lại</Text>
          </PressableScale>
        </Card>
      </Screen>
    );
  }

  const dependencyIds = detail.dependsOnWorkItemIds;
  const availableCandidates = (candidates ?? []).filter(
    (item) => item.id !== detail.id && !dependencyIds.includes(item.id)
  );
  const detailBannerError = refreshError ?? error?.message ?? null;

  return (
    <>
      <Screen
        action={
          <PressableScale
            accessibilityLabel="Sửa công việc"
            onPress={() =>
              router.push({ pathname: '/tasks/[id]/edit', params: { id: detail.id } })
            }
            scaleTo={0.95}
            style={styles.editButton}
            testID="work-item-detail-edit"
          >
            <Ionicons color={colors.primaryDeep} name="create-outline" size={16} />
            <Text style={styles.editText}>Sửa</Text>
          </PressableScale>
        }
        backTestID="work-item-detail-back"
        eyebrow="Công việc"
        onBack={() => router.back()}
        title="Chi tiết"
      >
        <LinearGradient
          colors={colors === lightColors ? lightGradients.hero : gradients.hero}
          end={{ x: 1, y: 1 }}
          start={{ x: 0, y: 0 }}
          style={styles.hero}
        >
          <IconBadge
            iconSize={24}
            name={workItemTypeIcon(detail.type)}
            size={54}
            tone="light"
          />
          <View style={styles.heroCopy}>
            <Text style={styles.heroTitle}>{detail.title}</Text>
            <View style={styles.heroPills}>
              <Pill
                label={`${workItemTypeLabel(detail.type)} · ${detail.complexity}`}
                tone="light"
              />
              <Pill label={workItemStatusLabel(detail.status)} tone="light" />
            </View>
          </View>
        </LinearGradient>

        <Card padding="lg" style={styles.section}>
          <SectionHeader subtitle="Các mốc quan trọng của công việc." title="Thông tin" />
          <View style={styles.infoGrid}>
            <InfoTile
              icon="calendar-outline"
              label="Hạn chót"
              value={detail.deadline ? formatDeadline(detail.deadline) : 'Chưa đặt'}
            />
            <InfoTile
              icon="hourglass-outline"
              label="Ước lượng"
              value={formatEstimate(detail.userEstimateMinutes)}
            />
            <InfoTile
              icon="time-outline"
              label="Tạo lúc"
              value={formatDeadline(detail.createdAt)}
            />
            {detail.closedAt ? (
              <InfoTile
                icon="checkmark-done-outline"
                label="Đóng lúc"
                value={formatDeadline(detail.closedAt)}
              />
            ) : null}
          </View>
        </Card>

        {detail.description ? (
          <Card padding="lg" style={styles.section}>
            <SectionHeader title="Mô tả" />
            <Text style={styles.body}>{detail.description}</Text>
          </Card>
        ) : null}

        <Card padding="lg" style={styles.section}>
          <SectionHeader subtitle="Chạm để cập nhật trạng thái." title="Trạng thái" />
          <View style={styles.chipRow}>
            {workItemStatusOptions.map((option) => (
              <Chip
                disabled={statusSaving !== null || detail.status === option.value}
                key={option.value}
                label={option.label}
                onPress={() => void changeStatus(option.value)}
                selected={detail.status === option.value}
                testID={`work-item-status-${option.value}`}
              />
            ))}
          </View>
          {statusSaving ? (
            <ActivityIndicator color={colors.primary} testID="work-item-status-saving" />
          ) : null}
        </Card>

        {detail.status === 'Open' ? (
          <Card padding="lg" style={styles.section} tone="primarySoft">
            <SectionHeader
              subtitle="Chọn thời lượng rồi bắt đầu khi bạn đã sẵn sàng."
              title="Bắt đầu phiên tập trung"
            />
            <StartSessionPanel
              onStarted={() => router.push('/focus')}
              workItemId={detail.id}
              workItemTitle={detail.title}
            />
          </Card>
        ) : null}

        {latestSessionByWorkItem[detail.id] ? (
          <Card padding="lg" style={styles.section}>
            <SectionHeader subtitle="Phiên gần nhất được mở trong lần dùng này." title="Phiên gần nhất" />
            <PressableScale
              accessibilityLabel="Xem phiên gần nhất"
              onPress={() =>
                router.push({
                  pathname: '/session/[id]',
                  params: { id: latestSessionByWorkItem[detail.id] },
                })
              }
              scaleTo={0.98}
              style={styles.sessionLink}
              testID="work-item-latest-session"
            >
              <IconBadge iconSize={18} name="timer-outline" size={38} tone="primarySoft" />
              <Text style={styles.sessionLinkText}>Xem phiên gần nhất</Text>
              <Ionicons color={colors.primary} name="chevron-forward" size={16} />
            </PressableScale>
          </Card>
        ) : null}

        <Card padding="lg" style={styles.section}>
          <SectionHeader
            actionLabel="+ Thêm"
            actionTestID="work-item-add-dependency"
            onAction={openPicker}
            subtitle="Gợi ý những việc nên xong trước; hiện chưa chặn bắt đầu phiên."
            title="Phụ thuộc"
          />
          {dependencyIds.length === 0 ? (
            <Text style={styles.mutedText}>Chưa có phụ thuộc.</Text>
          ) : dependencyItems.loading ? (
            <ActivityIndicator color={colors.primary} testID="work-item-dependencies-loading" />
          ) : (
            <View style={styles.dependencyList}>
              {dependencyIds.map((dependencyId) => {
                const item = dependencyItems.items[dependencyId];
                return (
                  <View key={dependencyId} style={styles.dependencyRow}>
                    <IconBadge
                      iconSize={16}
                      name="git-branch-outline"
                      size={36}
                      tone="muted"
                    />
                    <View style={styles.dependencyCopy}>
                      <Text style={styles.dependencyTitle}>
                        {item ? item.title : 'Không tải được công việc này.'}
                      </Text>
                      {item ? (
                        <Text style={styles.dependencyMeta}>
                          {workItemTypeLabel(item.type)} · {workItemStatusLabel(item.status)}
                        </Text>
                      ) : null}
                    </View>
                    <PressableScale
                      accessibilityState={{ disabled: removingId !== null }}
                      disabled={removingId !== null}
                      onPress={() => void removeDependency(dependencyId)}
                      scaleTo={0.96}
                      testID={`work-item-remove-dependency-${dependencyId}`}
                    >
                      <Text style={styles.dangerLink}>
                        {removingId === dependencyId ? 'Đang xóa…' : 'Xóa'}
                      </Text>
                    </PressableScale>
                  </View>
                );
              })}
            </View>
          )}
        </Card>

        {actionError ? (
          <View style={styles.errorBanner}>
            <Ionicons color={colors.danger} name="alert-circle-outline" size={18} />
            <Text style={styles.error} testID="work-item-action-error">
              {actionError}
            </Text>
          </View>
        ) : null}

        {detailBannerError ? (
          <View style={styles.errorBanner}>
            <Text style={styles.error} testID="work-item-detail-refresh-error">
              {detailBannerError}
            </Text>
            <PressableScale
              onPress={() =>
                void refreshDetail('Không tải lại được công việc. Vui lòng thử lại.')
              }
              scaleTo={0.96}
              testID="work-item-detail-refresh-retry"
            >
              <Text style={styles.linkText}>Thử lại</Text>
            </PressableScale>
          </View>
        ) : null}

        <Card padding="lg" style={styles.section}>
          <SectionHeader
            subtitle="Công việc đã có phiên làm việc sẽ không thể xóa."
            title="Xóa công việc"
          />
          <Button
            icon="trash-outline"
            label="Xóa công việc"
            loading={deleting}
            loadingTestID="work-item-deleting"
            onPress={confirmDelete}
            testID="work-item-delete"
            variant="dangerSolid"
          />
        </Card>
      </Screen>

      <Modal
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
        transparent
        visible={pickerOpen}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />
            <SectionHeader
              subtitle="Chọn một công việc để liên kết."
              title="Thêm phụ thuộc"
            />

            {candidatesLoading ? (
              <ActivityIndicator color={colors.primary} testID="dependency-candidates-loading" />
            ) : candidatesError ? (
              <View style={styles.modalState}>
                <Text style={styles.error}>{candidatesError}</Text>
                <PressableScale
                  onPress={() => void loadCandidates()}
                  scaleTo={0.96}
                  testID="dependency-candidates-retry"
                >
                  <Text style={styles.linkText}>Thử lại</Text>
                </PressableScale>
              </View>
            ) : availableCandidates.length === 0 ? (
              <Text style={styles.mutedText} testID="dependency-candidates-empty">
                Không còn công việc nào để thêm.
              </Text>
            ) : (
              <ScrollView style={styles.candidateList}>
                {availableCandidates.map((item) => (
                  <PressableScale
                    disabled={dependencySaving !== null}
                    key={item.id}
                    onPress={() => void addDependency(item.id)}
                    scaleTo={0.98}
                    style={styles.candidate}
                    testID={`dependency-candidate-${item.id}`}
                  >
                    <IconBadge
                      iconSize={16}
                      name={workItemTypeIcon(item.type)}
                      size={36}
                      tone="primarySoft"
                    />
                    <View style={styles.candidateCopy}>
                      <Text style={styles.candidateTitle}>{item.title}</Text>
                      <Text style={styles.dependencyMeta}>
                        {workItemTypeLabel(item.type)} · {workItemStatusLabel(item.status)}
                      </Text>
                    </View>
                    {dependencySaving === item.id ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <Ionicons color={colors.primary} name="add-circle-outline" size={20} />
                    )}
                  </PressableScale>
                ))}
              </ScrollView>
            )}

            {pickerError ? (
              <Text style={styles.error} testID="dependency-error">
                {pickerError}
              </Text>
            ) : null}

            <Button
              label="Đóng"
              onPress={() => setPickerOpen(false)}
              testID="dependency-close"
              variant="secondary"
            />
          </View>
        </View>
      </Modal>

      <ConfirmDialog
        cancelLabel="Hủy"
        confirmLabel="Xóa"
        destructive
        error={deleteError}
        loading={deleting}
        message={`Xóa "${detail.title}"? Hành động này không hoàn tác được.`}
        onCancel={() => {
          if (!deleting) {
            setDeleteDialogOpen(false);
          }
        }}
        onConfirm={() => {
          void performDelete();
        }}
        testIDPrefix="work-item-delete"
        title="Xóa công việc"
        visible={deleteDialogOpen}
      />
    </>
  );
}

function InfoTile({
  icon,
  label,
  value,
}: {
  icon: IoniconName;
  label: string;
  value: string;
}) {
  const { colors, styles } = useDetailTheme();
  return (
    <View style={styles.infoTile}>
      <View style={styles.infoLabelRow}>
        <Ionicons color={colors.primary} name={icon} size={14} />
        <Text style={styles.infoLabel}>{label}</Text>
      </View>
      <Text numberOfLines={2} style={styles.infoValue}>
        {value}
      </Text>
    </View>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  editButton: {
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editText: {
    color: colors.primaryDeep,
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  heroCopy: {
    flex: 1,
    gap: spacing.xs,
    minWidth: 0,
  },
  heroTitle: {
    ...text.h2,
    color: colors.white,
  },
  heroPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  section: {
    gap: spacing.sm,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  infoTile: {
    flexGrow: 1,
    flexBasis: '46%',
    gap: 4,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  infoLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  infoLabel: {
    ...text.caption,
    color: colors.muted,
    letterSpacing: 0.6,
  },
  infoValue: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  body: {
    ...text.body,
    color: colors.text,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  sessionLink: {
    minHeight: 56,
    padding: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  sessionLinkText: {
    flex: 1,
    color: colors.primary,
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
  dependencyList: {
    gap: spacing.xs,
  },
  dependencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  dependencyCopy: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  dependencyTitle: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  dependencyMeta: {
    ...text.small,
    color: colors.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  dangerLink: {
    color: colors.danger,
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xxs,
  },
  mutedText: {
    ...text.small,
    color: colors.muted,
  },
  error: {
    flex: 1,
    color: colors.danger,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  linkText: {
    color: colors.primary,
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    paddingVertical: spacing.xs,
  },
  centeredCard: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlay,
  },
  modalCard: {
    gap: spacing.md,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    backgroundColor: colors.surface,
  },
  modalHandle: {
    width: 44,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: spacing.xxs,
  },
  modalState: {
    gap: spacing.xs,
  },
  candidateList: {
    maxHeight: 340,
  },
  candidate: {
    minHeight: 56,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  candidateCopy: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  candidateTitle: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
  },
});

const darkStyles = createStyles(darkColors);
const lightStyles = createStyles(lightColors);
