export interface PendingHostedAuth {
  state: string;
  codeVerifier: string;
  redirectUri: string;
  createdAt: number;
}

/** Encodes bytes without padding for PKCE and OAuth state on native runtimes. */
export function base64Url(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let output = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const chunk = (bytes[index]! << 16) | ((bytes[index + 1] ?? 0) << 8) | (bytes[index + 2] ?? 0);
    output += alphabet[(chunk >> 18) & 63]! + alphabet[(chunk >> 12) & 63]!;
    if (index + 1 < bytes.length) output += alphabet[(chunk >> 6) & 63]!;
    if (index + 2 < bytes.length) output += alphabet[chunk & 63]!;
  }
  return output;
}

/** Resolves the exact registered redirect for native variants and the current web origin. */
export function getHostedCallbackUrl(scheme: string, webOrigin?: string): string {
  return webOrigin ? `${webOrigin.replace(/\/+$/, '')}/auth/callback` : `${scheme}://auth/callback`;
}

/** Validates a hosted callback against its single-use PKCE transaction. */
export function validateHostedCallback(
  params: Record<string, string | string[] | undefined>,
  pending: PendingHostedAuth | null,
  now = Date.now(),
): string {
  const value = (key: string): string | undefined => {
    const item = params[key];
    return typeof item === 'string' ? item : undefined;
  };
  const error = value('error');
  if (error) {
    throw new Error(value('error_description') || 'One Auth could not complete sign-in.');
  }
  if (!pending || now - pending.createdAt > 10 * 60_000 || now < pending.createdAt) {
    throw new Error('This sign-in request expired. Start sign-in again.');
  }
  if (!value('state') || value('state') !== pending.state) {
    throw new Error('This sign-in response could not be verified. Start sign-in again.');
  }
  const code = value('code');
  if (!code) {
    throw new Error('One Auth did not return a sign-in code. Start sign-in again.');
  }
  return code;
}
