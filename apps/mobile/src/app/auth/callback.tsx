import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { AuthButton } from '@/components/auth/AuthButton';
import { AuthScreenShell } from '@/components/auth/AuthScreenShell';
import { StatusBanner } from '@/components/auth/StatusBanner';
import { useAuthStore } from '@/features/auth/auth-store';
import { completeHostedSignIn } from '@/features/auth/hosted-auth';
import { colors } from '@/theme/colors';

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{
    code?: string;
    state?: string;
    error?: string;
    error_description?: string;
  }>();
  const router = useRouter();
  const setSession = useAuthStore((store) => store.setSession);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void completeHostedSignIn(params)
      .then(async (session) => {
        await setSession(session);
        router.replace(session.user.emailVerifiedAt ? '/' : '/verify-email');
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : 'Unable to complete sign-in.');
      });
  }, [params, router, setSession]);

  return (
    <AuthScreenShell
      eyebrow="One Auth"
      title={error ? 'Sign-in could not be completed' : 'Completing sign-in'}
      subtitle={error ? 'You can return to Welyt and try again.' : 'Returning securely to Welyt.'}
    >
      {error ? (
        <>
          <StatusBanner tone="error" message={error} />
          <AuthButton label="Back to sign in" onPress={() => router.replace('/sign-in')} />
        </>
      ) : (
        <ActivityIndicator size="small" color={colors.rust} />
      )}
    </AuthScreenShell>
  );
}
