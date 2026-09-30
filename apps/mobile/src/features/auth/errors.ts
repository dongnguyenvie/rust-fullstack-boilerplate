import type { TFunction } from 'i18next';
import type { CombinedError } from 'urql';

export type AuthError = {
  code: string;
  attemptsLeft?: number;
  retryAfterSeconds?: number;
  until?: string;
  purgeAt?: string;
  /** With `ACCOUNT_PENDING_DELETION`: single-use, 15 min; null once the purge date passed (ACC-103). */
  restoreToken?: string | null;
  /** With `ACCOUNT_BANNED` / `ACCOUNT_SUSPENDED` (MOD-81). */
  appealStatus?: 'NONE' | 'PENDING' | 'UPHELD' | 'OVERTURNED' | 'UNAVAILABLE';
  reasonCategory?: string | null;
  /** Single-use, 30 min; only while `appealStatus` is `NONE`. */
  appealToken?: string | null;
};

/**
 * Domain code of the first API error with its extra fields. The API sends them in
 * `extensions.originalError` (ACC-91); `extensions.code` is only the HTTP-level class.
 * Network failures map to `NETWORK`.
 */
export function readAuthError(error: CombinedError): AuthError {
  if (error.networkError) return { code: 'NETWORK' };
  const extensions = error.graphQLErrors[0]?.extensions ?? {};
  const original = (extensions.originalError ?? {}) as Partial<AuthError>;
  // The generic rate-limit guard sends no domain code, only the HTTP class.
  const fallback = extensions.code === 'TOO_MANY_REQUESTS' ? 'RATE_LIMITED' : 'UNKNOWN';
  const code = typeof original.code === 'string' ? original.code : fallback;
  return { ...original, code };
}

const KNOWN = new Set([
  'NETWORK',
  'INVALID_EMAIL',
  'INVALID_PHONE',
  'PHONE_COUNTRY_NOT_ALLOWED',
  'OTP_EXPIRED',
  'OTP_INVALID',
  'OTP_LOCKED',
  'OTP_COOLDOWN',
  'RATE_LIMITED',
  'INVALID_ID_TOKEN',
  'CONSENT_REQUIRED',
  'CONSENT_OUTDATED',
  'ACCOUNT_SUSPENDED',
  'ACCOUNT_BANNED',
  'ACCOUNT_PENDING_DELETION',
  'RESTORE_UNAVAILABLE',
]);

/** Translated message for an auth error (`auth.errors.<CODE>`). */
export function authErrorMessage(t: TFunction, error: AuthError): string {
  const key = KNOWN.has(error.code) ? error.code : 'UNKNOWN';
  return t(`auth.errors.${key}`, {
    count: error.attemptsLeft ?? 0,
    seconds: error.retryAfterSeconds ?? 0,
    until: error.until ? new Date(error.until).toLocaleDateString() : '',
    purgeAt: error.purgeAt ? new Date(error.purgeAt).toLocaleDateString() : '',
  });
}
