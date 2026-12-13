import { router } from 'expo-router';
import { useState } from 'react';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { useAuth } from '@/context/auth-context';
import { getDeviceTimeZoneId } from '@/services/device-time-zone';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [timeZoneId] = useState(getDeviceTimeZoneId);

  return (
    <AuthScaffold
      mode="register"
      timeZoneId={timeZoneId}
      onSubmit={async (input) => {
        await register(input);
        router.replace({ pathname: '/(auth)/login', params: { email: input.email } });
      }}
    />
  );
}
