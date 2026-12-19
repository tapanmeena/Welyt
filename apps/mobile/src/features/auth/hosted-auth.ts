import { buildHostedAuthorizeUrl } from '@tapanmeena/authkit-client';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { getAuthKitBaseUrl, getAuthKitClientId } from '@/lib/api-client';
import {
  base64Url,
  getHostedCallbackUrl,
  validateHostedCallback,
} from '@/lib/hosted-auth-contract';
import {
  clearPendingHostedAuth,
  loadPendingHostedAuth,
  savePendingHostedAuth,
} from '@/lib/secure-storage';
import { authApi } from './auth-api';

async function createPkce() {
  const [verifierBytes, stateBytes] = await Promise.all([
    Crypto.getRandomBytesAsync(32),
    Crypto.getRandomBytesAsync(16),
  ]);
  const codeVerifier = base64Url(verifierBytes);
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, codeVerifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  const codeChallenge = digest.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { codeVerifier, codeChallenge, state: base64Url(stateBytes) };
}

function getRedirectUri(): string {
  const scheme = Constants.expoConfig?.scheme;
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') throw new Error('The web origin is unavailable.');
    return getHostedCallbackUrl('', window.location.origin);
  }
  if (typeof scheme !== 'string' || !scheme)
    throw new Error('The Welyt URL scheme is unavailable.');
  return getHostedCallbackUrl(scheme);
}

/** Opens AuthKit's pool-aware hosted UI and persists its PKCE transaction for the callback. */
export async function startHostedSignIn(mode: 'login' | 'register' = 'login'): Promise<void> {
  const redirectUri = getRedirectUri();
  const { codeVerifier, codeChallenge, state } = await createPkce();
  const url = buildHostedAuthorizeUrl({
    issuerUrl: getAuthKitBaseUrl(),
    clientId: getAuthKitClientId(),
    redirectUri,
    codeChallenge,
    state,
    ...(mode === 'register' ? { mode } : {}),
  });
  await savePendingHostedAuth({ state, codeVerifier, redirectUri, createdAt: Date.now() });
  if (Platform.OS === 'web') {
    window.location.assign(url);
  } else {
    await Linking.openURL(url);
  }
}

let completion: {
  key: string;
  promise: Promise<Awaited<ReturnType<typeof authApi.exchangeHostedCode>>>;
} | null = null;

/** Consumes and exchanges a validated OAuth callback once, preserving Welyt profile/session behavior. */
export function completeHostedSignIn(
  params: Record<string, string | string[] | undefined>,
): Promise<Awaited<ReturnType<typeof authApi.exchangeHostedCode>>> {
  const key = JSON.stringify([params.state, params.code, params.error]);
  if (completion?.key === key) return completion.promise;

  const promise = (async () => {
    const pending = await loadPendingHostedAuth();
    try {
      const code = validateHostedCallback(params, pending);
      if (!pending) throw new Error('This sign-in request expired. Start sign-in again.');
      if (pending.redirectUri !== getRedirectUri()) {
        throw new Error('This sign-in request belongs to another Welyt address. Start again.');
      }
      await clearPendingHostedAuth();
      return await authApi.exchangeHostedCode({
        code,
        redirectUri: pending.redirectUri,
        codeVerifier: pending.codeVerifier,
      });
    } catch (error) {
      if (pending && params.state === pending.state) await clearPendingHostedAuth();
      throw error;
    }
  })();
  completion = { key, promise };
  void promise.catch(() => {
    if (completion?.key === key) completion = null;
  });
  return promise;
}
