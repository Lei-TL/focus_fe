import { useLocalSearchParams } from 'expo-router';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { useAuth } from '@/context/auth-context';

export default function LoginScreen() {
  const { login, status, retryBootstrap } = useAuth();
  const { email } = useLocalSearchParams<{ email?: string | string[] }>();

  return (
    <AuthScaffold
      mode="login"
      initialEmail={typeof email === 'string' ? email : ''}
      onSubmit={login}
      onRetryBootstrap={status === 'retryableError' ? retryBootstrap : undefined}
    />
  );
}
