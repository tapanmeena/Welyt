import { Link, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import { AuthScreenShell } from '@/components/auth/AuthScreenShell';
import { HostedSignInButton } from '@/components/auth/HostedSignInButton';
import { StatusBanner } from '@/components/auth/StatusBanner';
import { colors } from '@/theme/colors';

export default function SignInScreen() {
  const params = useLocalSearchParams<{ reset?: string; verified?: string }>();
  const infoMessage =
    params.reset === '1'
      ? 'Your password has been updated. Continue with One Auth to sign in.'
      : params.verified === '1'
        ? 'Your email address is verified. Continue with One Auth to sign in.'
        : null;

  return (
    <AuthScreenShell
      eyebrow="Account access"
      title="Welcome back"
      subtitle="Sign in to access your Welyt personal finance workspace."
      sectionLabel="One Auth"
    >
      {infoMessage ? <StatusBanner tone="success" message={infoMessage} /> : null}
      <Text style={styles.copy}>
        One Auth shows the sign-in methods currently available for your account.
      </Text>
      <HostedSignInButton />
      <Link href="/forgot-password" asChild>
        <Pressable accessibilityRole="link" hitSlop={6} style={styles.recovery}>
          <Text style={styles.recoveryLabel}>Account recovery</Text>
        </Pressable>
      </Link>
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  copy: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  recovery: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recoveryLabel: {
    color: colors.rust,
    fontSize: 12,
    fontWeight: '600',
  },
});
