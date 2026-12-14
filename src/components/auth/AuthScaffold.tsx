import Ionicons from '@expo/vector-icons/Ionicons';
import { isAxiosError } from 'axios';
import { router } from 'expo-router';
import { useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WelcomeScene } from '@/components/auth/WelcomeScene';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { TextField } from '@/components/ui/TextField';
import type { LoginRequest, RegisterInput } from '@/domain/auth';
import { authErrorMessage } from '@/services/auth-error-message';
import { useAppTheme } from '@/theme/theme-context';
import { layout, radius, spacing, text } from '@/theme/tokens';

type Props =
  | {
      mode: 'login';
      initialEmail: string;
      onSubmit: (input: LoginRequest) => Promise<void>;
      onRetryBootstrap?: () => Promise<void>;
    }
  | {
      mode: 'register';
      timeZoneId: string;
      onSubmit: (input: RegisterInput) => Promise<void>;
    };

type Field = 'displayName' | 'email' | 'password';
type FormError = { field: Field | 'form'; message: string; retry?: boolean };
const MIN_PASSWORD_LENGTH = 12;

function requestIssue(cause: unknown, registering: boolean): FormError {
  const response = isAxiosError<{ errors?: unknown }>(cause) ? cause.response : undefined;
  if (response?.status === 400) {
    const errors = response.data?.errors;
    // Follow the form order and keep server-provided message text out of the UI.
    if (errors && typeof errors === 'object') {
      const fields = Object.keys(errors).map(key => key.split('.').pop()?.toLowerCase());
      if (registering && fields.includes('displayname')) {
        return { field: 'displayName', message: 'Họ tên chưa hợp lệ. Vui lòng kiểm tra lại.' };
      }
      if (fields.includes('email')) {
        return { field: 'email', message: 'Email chưa hợp lệ. Vui lòng kiểm tra lại.' };
      }
      if (fields.includes('password')) {
        return { field: 'password', message: 'Mật khẩu chưa hợp lệ. Vui lòng kiểm tra lại.' };
      }
    }
    return { field: 'form', message: authErrorMessage(cause) };
  }
  return {
    field: registering && response?.status === 409 ? 'email' : 'password',
    message: authErrorMessage(cause),
    retry: isAxiosError(cause) && !response,
  };
}

type FieldProps = ComponentProps<typeof TextField> & {
  issue?: string;
  errorTestID: string;
  clearError: () => void;
  reveal: (y: number) => void;
};

function AuthField({ issue, errorTestID, clearError, reveal, onChangeText, hint, ...input }: FieldProps) {
  const { colors } = useAppTheme();
  const top = useRef(0);
  return (
    <View style={styles.inset} onLayout={({ nativeEvent }) => { top.current = nativeEvent.layout.y; }}>
      <TextField
        {...input}
        hint={issue ? undefined : hint}
        accessibilityHint={issue ?? hint}
        onChangeText={(value) => {
          clearError();
          onChangeText?.(value);
        }}
        style={styles.input}
      />
      {issue ? (
        <Text
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          testID={errorTestID}
          style={[styles.error, { color: colors.danger }]}
          onLayout={() => reveal(top.current)}
        >
          {issue}
        </Text>
      ) : null}
    </View>
  );
}

export function AuthScaffold(props: Props) {
  const { colors } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const { mode } = props;
  const registering = mode === 'register';
  const title = registering ? 'Tạo tài khoản' : 'Đăng nhập';
  const compact = height < 720;
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState(props.mode === 'login' ? props.initialEmail : '');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  async function submit() {
    if (inFlight.current) return;
    Keyboard.dismiss();
    if (registering && !displayName.trim()) {
      setError({ field: 'displayName', message: 'Vui lòng nhập họ tên.' });
      return;
    }
    if (!email.trim()) {
      setError({ field: 'email', message: 'Vui lòng nhập email.' });
      return;
    }
    if (!password || (registering && password.length < MIN_PASSWORD_LENGTH)) {
      setError({
        field: 'password',
        message: registering ? `Mật khẩu cần tối thiểu ${MIN_PASSWORD_LENGTH} ký tự.` : 'Vui lòng nhập mật khẩu.',
      });
      return;
    }

    inFlight.current = true;
    setError(null);
    setSubmitting(true);
    try {
      const credentials = { email: email.trim(), password };
      if (props.mode === 'register') {
        await props.onSubmit({ ...credentials, displayName: displayName.trim() });
      } else {
        await props.onSubmit(credentials);
      }
    } catch (cause) {
      setError(requestIssue(cause, registering));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const shared = {
    editable: !submitting,
    errorTestID: `${mode}-error`,
    clearError: () => setError(null),
    reveal: (y: number) => scroll.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: false }),
  };

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.page, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.page}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={[styles.content, compact && styles.compact]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ height: Math.min(width * 0.56, Math.max(112, height * 0.28), 260) }}>
            <WelcomeScene />
            <SafeAreaView edges={['top']} style={StyleSheet.absoluteFill} pointerEvents="box-none">
              <PressableScale
                accessibilityLabel="Quay lại"
                disabled={submitting}
                onPress={() => router.canGoBack() ? router.back() : router.replace('/(auth)/welcome')}
                style={[styles.back, { backgroundColor: colors.overlay }]}
              >
                <Ionicons name="arrow-back" size={22} color={colors.white} />
              </PressableScale>
            </SafeAreaView>
          </View>

          <Text accessibilityRole="header" style={[styles.inset, compact ? text.h1 : text.display, { color: colors.text }]}>
            {title}
          </Text>

          {props.mode === 'login' && props.onRetryBootstrap ? (
            <View testID="login-retry-banner" style={[styles.inset, styles.retry, { backgroundColor: colors.accentSoft, borderColor: colors.border }]}>
              <Text accessibilityRole="alert" style={[text.body, { color: colors.accentText }]}>
                Không khôi phục được phiên đăng nhập. Kiểm tra kết nối rồi thử lại.
              </Text>
              <Button label="Thử lại" accessibilityLabel="Thử khôi phục phiên đăng nhập" disabled={submitting}
                variant="ghost" onPress={props.onRetryBootstrap} />
            </View>
          ) : null}

          {registering ? (
            <AuthField
              {...shared}
              testID="register-displayName"
              label="Họ tên"
              value={displayName}
              onChangeText={setDisplayName}
              autoCapitalize="words"
              textContentType="name"
              placeholder="Tên bạn muốn được gọi"
              issue={error?.field === 'displayName' ? error.message : undefined}
            />
          ) : null}
          <AuthField
            {...shared}
            testID={`${mode}-email`}
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="ban@example.com"
            onSubmitEditing={registering ? undefined : () => void submit()}
            returnKeyType={registering ? 'default' : 'go'}
            issue={error?.field === 'email' ? error.message : undefined}
          />
          <AuthField
            {...shared}
            testID={`${mode}-password`}
            label="Mật khẩu"
            value={password}
            onChangeText={setPassword}
            hint={registering ? `Tối thiểu ${MIN_PASSWORD_LENGTH} ký tự.` : undefined}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Nhập mật khẩu"
            secureTextEntry={!passwordVisible}
            textContentType={registering ? 'newPassword' : 'password'}
            onSubmitEditing={() => void submit()}
            returnKeyType="go"
            issue={error?.field === 'password' ? error.message : undefined}
            trailingAction={{
              icon: passwordVisible ? 'eye-off-outline' : 'eye-outline',
              accessibilityLabel: passwordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu',
              onPress: () => setPasswordVisible((visible) => !visible),
              testID: `${mode}-password-toggle`,
            }}
          />

          {props.mode === 'register' ? (
            <Text style={[styles.inset, text.small, { color: colors.muted }]} testID="register-timezone">
              Dùng múi giờ thiết bị: {props.timeZoneId}
            </Text>
          ) : null}

          <View style={[styles.inset, styles.actions]}>
            {error?.field === 'form' ? (
              <Text
                accessibilityLiveRegion="polite"
                accessibilityRole="alert"
                testID={shared.errorTestID}
                style={[styles.error, { color: colors.danger }]}
              >
                {error.message}
              </Text>
            ) : null}
            <Button
              label={error?.retry ? 'Thử lại' : title}
              loading={submitting}
              loadingTestID={`${mode}-submitting`}
              onPress={() => void submit()}
              testID={`${mode}-submit`}
              style={styles.primary}
            />
            <Button
              label={registering ? 'Đăng nhập' : 'Tạo tài khoản'}
              variant="ghost"
              disabled={submitting}
              onPress={() => router.replace(registering ? '/(auth)/login' : '/(auth)/register')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    gap: spacing.lg,
    paddingBottom: spacing.xl,
  },
  compact: { gap: spacing.sm, paddingBottom: spacing.xs },
  inset: { marginHorizontal: layout.screenPadding },
  input: { fontSize: 16 },
  error: { ...text.smallMedium, marginTop: spacing.xs },
  actions: { gap: spacing.xs },
  primary: { minHeight: 54 },
  back: {
    width: 44,
    height: 44,
    margin: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  retry: { padding: spacing.sm, borderRadius: radius.md, borderWidth: 1 },
});
