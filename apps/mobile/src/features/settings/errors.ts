import type { TFunction } from 'i18next';
import { authErrorMessage, type AuthError } from '@/features/auth';

const KNOWN = new Set(['IDENTITY_IN_USE', 'LAST_IDENTITY', 'SOCIAL_FAILED', 'NOT_FOUND', 'EXPORT_RATE_LIMITED', 'EXPORT_EXPIRED', 'EXPORT_NOT_READY']);

/** `settings.errors.<CODE>` for account codes; OTP, email and ban codes reuse the auth texts. */
export function settingsErrorMessage(t: TFunction, error: AuthError): string {
  if (KNOWN.has(error.code)) return t(`settings.errors.${error.code}`);
  return authErrorMessage(t, error);
}
