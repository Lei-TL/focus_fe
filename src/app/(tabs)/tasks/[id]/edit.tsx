import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconBadge } from '@/components/ui/IconBadge';
import { WorkItemForm } from '@/components/work-items/WorkItemForm';
import type { CreateWorkItemRequest } from '@/core/api/types';
import { useWorkItemDetail } from '@/hooks/use-work-item-detail';
import {
  workItemFormValuesFromDetail,
  type WorkItemFormErrors,
} from '@/services/work-item-form';
import { toWorkItemError } from '@/services/work-item-error';
import { updateWorkItem } from '@/services/work-items-service';
import { colors, spacing, text } from '@/theme/tokens';

export default function EditWorkItemScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { detail, loading, error, refresh } = useWorkItemDetail(id);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<WorkItemFormErrors>({});

  async function submit(request: CreateWorkItemRequest) {
    if (!id || submitting) {
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});
    try {
      await updateWorkItem(id, request);
      setSubmitting(false);
      router.back();
    } catch (updateError) {
      const mapped = toWorkItemError(updateError, 'update');
      setSubmitError(mapped.message);
      setFieldErrors(mapped.fieldErrors);
      setSubmitting(false);
    }
  }

  if (loading && !detail) {
    return (
      <Screen
        onBack={() => router.back()}
        backTestID="work-item-edit-back"
        eyebrow="Công việc"
        title="Chỉnh sửa công việc"
      >
        <Card>
          <View style={styles.stateBlock}>
            <ActivityIndicator color={colors.primary} testID="work-item-edit-loading" />
            <Text style={styles.stateText}>Đang tải công việc…</Text>
          </View>
        </Card>
      </Screen>
    );
  }

  if (!detail) {
    return (
      <Screen
        onBack={() => router.back()}
        backTestID="work-item-edit-back"
        eyebrow="Công việc"
        title="Chỉnh sửa công việc"
      >
        <Card>
          <View style={styles.stateBlock}>
            <IconBadge name="alert-circle-outline" size={48} tone="accentSoft" />
            <Text style={styles.error} testID="work-item-edit-error">
              {error?.message ?? 'Không tìm thấy công việc.'}
            </Text>
            <Button
              icon="refresh"
              label="Thử lại"
              onPress={refresh}
              testID="work-item-edit-retry"
            />
          </View>
        </Card>
      </Screen>
    );
  }

  return (
    <WorkItemForm
      key={detail.id}
      initialValues={workItemFormValuesFromDetail(detail)}
      mode="update"
      submitLabel="Lưu thay đổi"
      submitting={submitting}
      serverError={submitError}
      serverFieldErrors={fieldErrors}
      onSubmit={(request) => void submit(request)}
      onCancel={() => router.back()}
      testIDPrefix="work-item-edit"
    />
  );
}

const styles = StyleSheet.create({
  stateBlock: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  stateText: {
    ...text.small,
  },
  error: {
    ...text.bodyMedium,
    color: colors.danger,
    textAlign: 'center',
  },
});
