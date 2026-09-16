import type { TFunction } from 'i18next';
import type { AuthError } from '@/features/auth';

const KNOWN = new Set([
  'NETWORK',
  'INVALID_FIRST_NAME',
  'TEXT_CONTACT_INFO',
  'INVALID_BIRTHDAY',
  'BIRTHDAY_LOCKED',
  'PHOTOS_MIN',
  'INVALID_LOCATION',
  'ONBOARDING_INCOMPLETE',
  'RATE_LIMITED',
]);

/** Translated message for an onboarding error (`onboarding.errors.<CODE>`). */
export function onboardingErrorMessage(t: TFunction, error: AuthError): string {
  return t(`onboarding.errors.${KNOWN.has(error.code) ? error.code : 'UNKNOWN'}`, { seconds: error.retryAfterSeconds ?? 0 });
}
