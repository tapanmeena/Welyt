import AsyncStorage from '@react-native-async-storage/async-storage';
import { authUserSchema, type AuthUserDto } from '@welyt/shared';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { z } from 'zod';
import type { PendingHostedAuth } from './hosted-auth-contract';

const androidTestId =
  __DEV__ && Platform.OS === 'android' ? process.env.EXPO_PUBLIC_WELYT_ANDROID_TEST_ID : undefined;
if (androidTestId !== undefined && !/^[a-f0-9]{16}$/.test(androidTestId)) {
  throw new Error('Invalid Android test session ID');
}
export const isAndroidTestSession = androidTestId !== undefined;
const sessionPrefix =
  androidTestId === undefined ? 'welyt.auth' : `welyt.e2e.${androidTestId}.auth`;
const REFRESH_TOKEN_KEY = `${sessionPrefix}.refresh_token`;
const CACHED_USER_KEY = `${sessionPrefix}.cached_user`;
const PENDING_HOSTED_AUTH_KEY = `${sessionPrefix}.hosted_auth`;

const persistedSessionSchema = z.object({
  refreshToken: z.string().min(1),
  user: authUserSchema,
});

const pendingHostedAuthSchema = z.object({
  state: z.string().min(1),
  codeVerifier: z.string().min(43),
  redirectUri: z.string().min(1),
  createdAt: z.number(),
});

export type PersistedSession = z.infer<typeof persistedSessionSchema>;

const isNativeSecureStoreAvailable = Platform.OS === 'ios' || Platform.OS === 'android';

async function getRawItem(key: string): Promise<string | null> {
  if (isNativeSecureStoreAvailable) {
    return SecureStore.getItemAsync(key);
  }
  if (typeof window === 'undefined') {
    return null;
  }
  return AsyncStorage.getItem(key);
}

async function setRawItem(key: string, value: string): Promise<void> {
  if (isNativeSecureStoreAvailable) {
    await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    return;
  }
  if (typeof window === 'undefined') {
    return;
  }
  await AsyncStorage.setItem(key, value);
}

async function deleteRawItem(key: string): Promise<void> {
  if (isNativeSecureStoreAvailable) {
    await SecureStore.deleteItemAsync(key);
    return;
  }
  if (typeof window === 'undefined') {
    return;
  }
  await AsyncStorage.removeItem(key);
}

export async function loadPersistedSession(): Promise<PersistedSession | null> {
  try {
    const [refreshToken, rawUser] = await Promise.all([
      getRawItem(REFRESH_TOKEN_KEY),
      getRawItem(CACHED_USER_KEY),
    ]);

    if (!refreshToken || !rawUser) {
      return null;
    }

    const parsedUser: unknown = JSON.parse(rawUser);
    const validated = persistedSessionSchema.safeParse({
      refreshToken,
      user: parsedUser,
    });

    if (!validated.success) {
      await clearPersistedSession();
      return null;
    }

    return validated.data;
  } catch {
    return null;
  }
}

export async function savePersistedSession(session: {
  refreshToken: string;
  user: AuthUserDto;
}): Promise<void> {
  await Promise.all([
    setRawItem(REFRESH_TOKEN_KEY, session.refreshToken),
    setRawItem(CACHED_USER_KEY, JSON.stringify(session.user)),
  ]);
}

export async function updatePersistedRefreshToken(refreshToken: string): Promise<void> {
  await setRawItem(REFRESH_TOKEN_KEY, refreshToken);
}

export async function updatePersistedUser(user: AuthUserDto): Promise<void> {
  await setRawItem(CACHED_USER_KEY, JSON.stringify(user));
}

export async function clearPersistedSession(): Promise<void> {
  await Promise.all([deleteRawItem(REFRESH_TOKEN_KEY), deleteRawItem(CACHED_USER_KEY)]);
}

/** Saves the single-use OAuth transaction so a browser round trip can resume after app relaunch. */
export async function savePendingHostedAuth(pending: PendingHostedAuth): Promise<void> {
  await setRawItem(PENDING_HOSTED_AUTH_KEY, JSON.stringify(pending));
}

/** Returns the saved OAuth transaction, or null when none is valid. */
export async function loadPendingHostedAuth(): Promise<PendingHostedAuth | null> {
  const raw = await getRawItem(PENDING_HOSTED_AUTH_KEY);
  if (!raw) return null;
  try {
    const parsed = pendingHostedAuthSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch (error) {
    if (error instanceof SyntaxError) {
      await clearPendingHostedAuth();
      return null;
    }
    throw error;
  }
}

/** Removes the saved OAuth transaction after it is consumed or cancelled. */
export async function clearPendingHostedAuth(): Promise<void> {
  await deleteRawItem(PENDING_HOSTED_AUTH_KEY);
}
