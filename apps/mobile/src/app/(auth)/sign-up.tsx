import { useRouter } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { AuthScreenShell } from '@/components/auth/AuthScreenShell';
import { HostedSignInButton } from '@/components/auth/HostedSignInButton';
import { colors } from '@/theme/colors';

export default function SignUpScreen() {
  const router = useRouter();

  return (
    <AuthScreenShell
      eyebrow="Get started"
      title="Create your account"
      subtitle="Continue to One Auth to check registration availability."
      sectionLabel="One Auth"
      backLabel="Sign in"
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/sign-in');
      }}
    >
      <Text style={styles.copy}>
        Account registration and sign-in options are managed by One Auth.
      </Text>
      <HostedSignInButton mode="register" />
    </AuthScreenShell>
  );
}

const styles = StyleSheet.create({
  copy: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
  },
});
