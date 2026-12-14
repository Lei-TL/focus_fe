import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenBackground } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { PressableScale } from '@/components/ui/PressableScale';
import { TextField } from '@/components/ui/TextField';
import { FormField } from '@/components/work-items/FormField';
import type { CreateWorkItemRequest } from '@/core/api/types';
import {
  buildDeadlinePresets,
  validateWorkItemForm,
  type WorkItemFormErrors,
  type WorkItemFormMode,
  type WorkItemFormValues,
} from '@/services/work-item-form';
import {
  workItemComplexityOptions,
  workItemTypeLabel,
  workItemTypeOptions,
} from '@/services/work-item-options';
import { useAppTheme } from '@/theme/theme-context';
import { fonts, layout, radius, spacing, text, type AppColors } from '@/theme/tokens';

const EMPTY_FIELD_KEYS = new Set<keyof WorkItemFormErrors>();

type Props = {
  initialValues: WorkItemFormValues;
  mode: WorkItemFormMode;
  submitLabel: string;
  submitting: boolean;
  serverError?: string | null;
  serverFieldErrors?: WorkItemFormErrors;
  onSubmit: (request: CreateWorkItemRequest) => void;
  onCancel: () => void;
  testIDPrefix: string;
};

export function WorkItemForm({
  initialValues,
  mode,
  submitLabel,
  submitting,
  serverError,
  serverFieldErrors,
  onSubmit,
  onCancel,
  testIDPrefix,
}: Props) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<WorkItemFormErrors>({});
  const classificationDirtyRef = useRef(false);
  const [showClassification, setShowClassification] = useState(() => mode === 'update');
  const [showMore, setShowMore] = useState(
    () =>
      mode === 'update' ||
      Boolean(initialValues.description.trim() || initialValues.deadline.trim() || initialValues.userEstimateMinutes.trim())
  );
  const [clearedServerFields, setClearedServerFields] = useState<{
    source: WorkItemFormErrors | undefined;
    keys: Set<keyof WorkItemFormErrors>;
  }>({ source: undefined, keys: new Set() });

  useEffect(() => {
    if (mode !== 'create' || classificationDirtyRef.current) return;
    setValues((current) =>
      current.type === initialValues.type && current.complexity === initialValues.complexity
        ? current
        : { ...current, type: initialValues.type, complexity: initialValues.complexity }
    );
  }, [initialValues.complexity, initialValues.type, mode]);

  const clearedServerKeys =
    clearedServerFields.source === serverFieldErrors
      ? clearedServerFields.keys
      : EMPTY_FIELD_KEYS;

  function clearFieldError(current: WorkItemFormErrors, key: keyof WorkItemFormErrors) {
    if (!current[key]) {
      return current;
    }
    const next = { ...current };
    delete next[key];
    return next;
  }

  function setField<K extends keyof WorkItemFormValues>(
    key: K,
    value: WorkItemFormValues[K]
  ) {
    if (key === 'type' || key === 'complexity') {
      classificationDirtyRef.current = true;
    }
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => clearFieldError(current, key as keyof WorkItemFormErrors));

    const field = key as keyof WorkItemFormErrors;
    if (!serverFieldErrors?.[field]) {
      return;
    }
    setClearedServerFields((current) => {
      const keys = new Set(
        current.source === serverFieldErrors ? current.keys : EMPTY_FIELD_KEYS
      );
      keys.add(field);
      return { source: serverFieldErrors, keys };
    });
  }

  function errorFor(key: keyof WorkItemFormErrors): string | undefined {
    return (
      errors[key] ??
      (clearedServerKeys.has(key) ? undefined : serverFieldErrors?.[key])
    );
  }

  function handleSubmit() {
    if (submitting) {
      return;
    }
    const result = validateWorkItemForm(values, mode);
    setErrors(result.errors);
    if (result.request) {
      onSubmit(result.request);
    }
  }

  const isCreate = mode === 'create';
  const classificationExpanded =
    showClassification || Boolean(errorFor('type') || errorFor('complexity'));
  const complexityLabel =
    workItemComplexityOptions.find((option) => option.value === values.complexity)?.label ??
    values.complexity;
  const moreExpanded =
    showMore ||
    Boolean(errorFor('description') || errorFor('deadline') || errorFor('userEstimateMinutes'));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <ScreenBackground />
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.content}>
            <View style={styles.header}>
              <PressableScale
                accessibilityLabel="Hủy và quay lại"
                disabled={submitting}
                onPress={onCancel}
                scaleTo={0.94}
                style={styles.backButton}
                testID={`${testIDPrefix}-cancel`}
              >
                <Ionicons color={colors.primaryDeep} name="chevron-back" size={22} />
              </PressableScale>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>
                  {isCreate ? 'Tạo công việc' : 'Sửa công việc'}
                </Text>
              </View>
            </View>

            <Card padding="xl" style={styles.card}>
              <TextField
                editable={!submitting}
                error={errorFor('title')}
                label="Tiêu đề"
                maxLength={200}
                onChangeText={(value) => setField('title', value)}
                placeholder="Việc cần làm"
                testID={`${testIDPrefix}-title`}
                value={values.title}
              />

              {isCreate ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityState={{ expanded: classificationExpanded }}
                  onPress={() => setShowClassification((prev) => !prev)}
                  scaleTo={0.985}
                  style={[
                    styles.classificationSummary,
                    { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                  ]}
                  testID={`${testIDPrefix}-classification-toggle`}
                >
                  <View style={styles.classificationCopy}>
                    <Text style={[styles.classificationLabel, { color: colors.muted }]}>
                      Phân loại mặc định
                    </Text>
                    <Text style={[styles.classificationValue, { color: colors.text }]}>
                      {workItemTypeLabel(values.type)} · {complexityLabel}
                    </Text>
                  </View>
                  <Text style={[styles.classificationAction, { color: colors.primary }]}>
                    {classificationExpanded ? 'Xong' : 'Đổi'}
                  </Text>
                </PressableScale>
              ) : null}

              {classificationExpanded ? (
                <>
                  <FormField error={errorFor('type')} label="Loại công việc">
                    <View style={styles.chipRow}>
                      {workItemTypeOptions.map((option) => (
                        <Chip
                          key={option.value}
                          disabled={submitting}
                          label={option.label}
                          onPress={() => setField('type', option.value)}
                          selected={values.type === option.value}
                          testID={`${testIDPrefix}-type-${option.value}`}
                        />
                      ))}
                    </View>
                  </FormField>

                  <FormField error={errorFor('complexity')} label="Độ phức tạp">
                    <View style={styles.chipRow}>
                      {workItemComplexityOptions.map((option) => (
                        <Chip
                          key={option.value}
                          disabled={submitting}
                          label={option.label}
                          onPress={() => setField('complexity', option.value)}
                          selected={values.complexity === option.value}
                          testID={`${testIDPrefix}-complexity-${option.value}`}
                        />
                      ))}
                    </View>
                  </FormField>
                </>
              ) : null}

              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ expanded: moreExpanded }}
                onPress={() => setShowMore((prev) => !prev)}
                scaleTo={0.98}
                style={styles.moreToggle}
                testID={`${testIDPrefix}-more-toggle`}
              >
                <Text style={[styles.moreToggleText, { color: colors.primary }]}>
                  {moreExpanded ? 'Ẩn tùy chọn thêm' : 'Tùy chọn thêm (mô tả, hạn chót, ước lượng)'}
                </Text>
                <Ionicons
                  color={colors.primary}
                  name={moreExpanded ? 'chevron-up' : 'chevron-down'}
                  size={16}
                />
              </PressableScale>

              {moreExpanded ? (
                <>
                  <TextField
                    editable={!submitting}
                    error={errorFor('description')}
                    label="Mô tả"
                    maxLength={5000}
                    multiline
                    onChangeText={(value) => setField('description', value)}
                    placeholder="Mô tả thêm (không bắt buộc)"
                    testID={`${testIDPrefix}-description`}
                    value={values.description}
                  />

                  <TextField
                    autoCapitalize="none"
                    autoCorrect={false}
                    editable={!submitting}
                    error={errorFor('deadline')}
                    hint="Chọn nhanh bên dưới hoặc nhập YYYY-MM-DDTHH:mm"
                    label="Hạn chót"
                    onChangeText={(value) => setField('deadline', value)}
                    placeholder="2026-12-31T18:00"
                    testID={`${testIDPrefix}-deadline`}
                    value={values.deadline}
                  />
                  <View style={styles.chipRow}>
                    {buildDeadlinePresets().map((preset) => (
                      <Chip
                        key={preset.id}
                        disabled={submitting}
                        label={preset.label}
                        onPress={() => setField('deadline', preset.value)}
                        selected={values.deadline === preset.value}
                        testID={`${testIDPrefix}-deadline-${preset.id}`}
                      />
                    ))}
                    {values.deadline ? (
                      <Chip
                        disabled={submitting}
                        label="Xóa"
                        onPress={() => setField('deadline', '')}
                        testID={`${testIDPrefix}-deadline-clear`}
                      />
                    ) : null}
                  </View>

                  <TextField
                    editable={!submitting}
                    error={errorFor('userEstimateMinutes')}
                    keyboardType="number-pad"
                    label="Ước lượng (phút)"
                    onChangeText={(value) => setField('userEstimateMinutes', value)}
                    placeholder="Ví dụ: 90"
                    testID={`${testIDPrefix}-estimate`}
                    value={values.userEstimateMinutes}
                  />
                </>
              ) : null}

              {serverError ? (
                <View style={styles.errorBox}>
                  <Ionicons color={colors.danger} name="alert-circle-outline" size={18} />
                  <Text style={styles.error} testID={`${testIDPrefix}-error`}>
                    {serverError}
                  </Text>
                </View>
              ) : null}

              <Button
                icon={isCreate ? 'leaf-outline' : 'checkmark'}
                label={submitLabel}
                loading={submitting}
                loadingTestID={`${testIDPrefix}-submitting`}
                onPress={handleSubmit}
                testID={`${testIDPrefix}-submit`}
              />
            </Card>

            <Text style={styles.footerHint}>
              Bạn có thể quay lại chỉnh sửa bất cứ lúc nào trước khi bắt đầu.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: AppColors) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safeArea: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    ...text.caption,
    color: colors.primary,
  },
  title: {
    ...text.h1,
    color: colors.text,
    fontSize: 26,
    lineHeight: 32,
  },
  card: {
    gap: spacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  moreToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  moreToggleText: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  classificationSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  classificationCopy: {
    flex: 1,
    gap: 2,
  },
  classificationLabel: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 15,
  },
  classificationValue: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  classificationAction: {
    fontFamily: fonts.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  error: {
    flex: 1,
    color: colors.danger,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  footerHint: {
    ...text.small,
    color: colors.muted,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
});
