import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Link, router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/context/auth-context';
import { authErrorMessage } from '@/services/auth-error-message';
import { getDeviceTimeZoneId } from '@/services/device-time-zone';
import { colors, fonts, radius, spacing, text } from '@/theme/tokens';

const MIN_PASSWORD_LENGTH = 12;

export default function RegisterScreen() {
  const { register } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [timeZoneId] = useState(() => getDeviceTimeZoneId());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async () => {
    if (submitting) {
      return;
    }
    setError(null);
    if (!email.trim() || !displayName.trim() || !password) {
      setError('Vui lòng nhập đủ họ tên, email và mật khẩu.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Mật khẩu cần tối thiểu ${MIN_PASSWORD_LENGTH} ký tự.`);
      return;
    }
    setSubmitting(true);
    try {
      await register({ email: email.trim(), password, displayName: displayName.trim() });
      router.replace('/(auth)/login');
    } catch (submitError) {
      setError(authErrorMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthScaffold
      eyebrow="Một khởi đầu mới"
      subtitle="Tạo tài khoản để gieo những phiên tập trung đầu tiên."
      title="Bắt đầu khu vườn của bạn"
    >
      <Card padding="xl" style={styles.card}>
        <TextField
          autoCapitalize="words"
          editable={!submitting}
          icon="person-outline"
          label="Họ tên"
          onChangeText={setDisplayName}
          placeholder="Tên bạn muốn được gọi"
          testID="register-displayName"
          textContentType="name"
          value={displayName}
        />
        <TextField
          autoCapitalize="none"
          autoCorrect={false}
          editable={!submitting}
          icon="mail-outline"
          keyboardType="email-address"
          label="Email"
          onChangeText={setEmail}
          placeholder="ban@focus.vn"
          testID="register-email"
          textContentType="emailAddress"
          value={email}
        />
        <TextField
          autoCapitalize="none"
          editable={!submitting}
          hint="Tối thiểu 12 ký tự."
          icon="lock-closed-outline"
          label="Mật khẩu"
          onChangeText={setPassword}
          onSubmitEditing={() => void onSubmit()}
          placeholder="Tạo mật khẩu an toàn"
          returnKeyType="go"
          secureTextEntry={!passwordVisible}
          testID="register-password"
          textContentType="newPassword"
          trailingAction={{
            icon: passwordVisible ? 'eye-off-outline' : 'eye-outline',
            accessibilityLabel: passwordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu',
            onPress: () => setPasswordVisible((visible) => !visible),
            testID: 'register-password-toggle',
          }}
          value={password}
        />
        <Text style={styles.timeZone} testID="register-timezone">
          Dùng múi giờ thiết bị: {timeZoneId}
        </Text>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons color={colors.danger} name="alert-circle-outline" size={18} />
            <Text
              accessibilityLiveRegion="polite"
              accessibilityRole="alert"
              style={styles.error}
              testID="register-error"
            >
              {error}
            </Text>
          </View>
        ) : null}

        <Button
          label="Tạo tài khoản"
          loading={submitting}
          loadingTestID="register-submitting"
          onPress={() => void onSubmit()}
          testID="register-submit"
        />

        <Link href="/(auth)/login" style={styles.link}>
          <Text style={styles.linkText}>
            Đã có tài khoản? <Text style={styles.linkStrong}>Đăng nhập</Text>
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
  timeZone: {
    ...text.small,
    marginTop: -spacing.xs,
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
