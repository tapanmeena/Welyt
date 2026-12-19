import { useState } from 'react';
import { startHostedSignIn } from '@/features/auth/hosted-auth';
import { AuthButton } from './AuthButton';
import { StatusBanner } from './StatusBanner';

/** Opens the pool-aware One Auth page without hardcoding available methods in Welyt. */
export function HostedSignInButton({ mode = 'login' }: { mode?: 'login' | 'register' }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <StatusBanner tone="error" message={error} />
      <AuthButton
        label="Continue with One Auth"
        loading={opening}
        onPress={() => {
          setOpening(true);
          setError(null);
          void startHostedSignIn(mode)
            .catch((cause: unknown) => {
              setError(cause instanceof Error ? cause.message : 'Unable to open One Auth.');
            })
            .finally(() => setOpening(false));
        }}
      />
    </>
  );
}
