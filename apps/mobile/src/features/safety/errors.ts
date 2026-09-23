import type { TFunction } from 'i18next';
import type { AuthError } from '@/features/auth';

const KNOWN = new Set(['DETAILS_REQUIRED', 'RATE_LIMITED', 'NETWORK']);

export function safetyErrorMessage(t: TFunction, error: AuthError) {
  return KNOWN.has(error.code) ? t(`safety.errors.${error.code}`) : t('safety.errors.generic');
}
