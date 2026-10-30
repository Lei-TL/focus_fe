import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/context/auth-context';
import { authErrorMessage } from '@/services/auth-error-message';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export default function LoginScreen() {
  const { login, status, retryBootstrap } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async () => {
    if (submitting) {
      return;
    }
    setError(null);
    if (!email.trim() || !password) {
      setError('Vui lòng nhập email và mật khẩu.');
      return;
    }
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
    } catch (submitError) {
      setError(authErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScaffold
      eyebrow="Chào mừng trở lại"
      subtitle="Một phiên tập trung nhẹ nhàng đang chờ bạn tiếp tục."
      title="Trở lại vườn tập trung"
    >
      <Card padding="xl" style={styles.card}>
        {status === 'retryableError' ? (
          <View style={styles.retryBanner} testID="login-retry-banner">
            <View style={styles.retryCopy}>
              <Ionicons color={colors.accentText} name="cloud-offline-outline" size={18} />
              <Text style={styles.retryText}>
                Không khôi phục được phiên đăng nhập. Kiểm tra kết nối rồi thử lại.
              </Text>
            </View>
            <PressableScale
              accessibilityLabel="Thử khôi phục phiên đăng nhập"
              disabled={submitting}
              onPress={() => void retryBootstrap()}
              scaleTo={0.96}
              style={styles.retryAction}
            >
              <Text style={styles.retryActionText}>Thử lại</Text>
            </PressableScale>
          </View>
        ) : null}

        <TextField
          autoCapitalize="none"
          autoCorrect={false}
          editable={!submitting}
          icon="mail-outline"
          keyboardType="email-address"
          label="Email"
          onChangeText={setEmail}
          onSubmitEditing={() => void onSubmit()}
          placeholder="ban@focus.vn"
          returnKeyType="next"
          testID="login-email"
          textContentType="emailAddress"
          value={email}
        />
        <TextField
          autoCapitalize="none"
          editable={!submitting}
          icon="lock-closed-outline"
          label="Mật khẩu"
          onChangeText={setPassword}
          onSubmitEditing={() => void onSubmit()}
          placeholder="Nhập mật khẩu"
          returnKeyType="go"
          secureTextEntry={!passwordVisible}
          testID="login-password"
          textContentType="password"
          trailingAction={{
            icon: passwordVisible ? 'eye-off-outline' : 'eye-outline',
            accessibilityLabel: passwordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu',
            onPress: () => setPasswordVisible((visible) => !visible),
            testID: 'login-password-toggle',
          }}
          value={password}
        />

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons color={colors.danger} name="alert-circle-outline" size={18} />
            <Text
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
              style={styles.error}
              testID="login-error"
            >
              {error}
            </Text>
          </View>
        ) : null}

        <Button
          label="Đăng nhập"
          loading={submitting}
          loadingTestID="login-submitting"
          onPress={() => void onSubmit()}
          testID="login-submit"
        />

        <View style={styles.dividerRow}>
          <View style={styles.divider} />
          <Text style={styles.dividerText}>hoặc</Text>
          <View style={styles.divider} />
        </View>

        <Link href="/(auth)/register" style={styles.link}>
          <Text style={styles.linkText}>
            Chưa có tài khoản? <Text style={styles.linkStrong}>Tạo khu vườn mới</Text>
          </Text>
        </Link>
      </Card>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  retryBanner: {
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
  },
  retryCopy: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  retryText: {
    flex: 1,
    color: colors.accentText,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  retryAction: {
    minHeight: 44,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  retryActionText: {
    color: colors.accentText,
    fontFamily: fonts.bold,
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
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
  },
  link: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  linkText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  linkStrong: {
    color: colors.primary,
    fontFamily: fonts.bold,
  },
});
