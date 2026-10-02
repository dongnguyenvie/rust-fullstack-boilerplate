import type { TFunction } from 'i18next';
import type { DeckError } from './use-deck';

const KNOWN = new Set(['NETWORK', 'RATE_LIMITED', 'REWIND_NOT_ALLOWED', 'ENTITLEMENT_REQUIRED', 'ONBOARDING_REQUIRED', 'TEMPORARILY_UNAVAILABLE']);

/** Translated message for a discover error (`discover.errors.<CODE>`). */
export function discoverErrorMessage(t: TFunction, error: DeckError): string {
  return t(`discover.errors.${KNOWN.has(error.code) ? error.code : 'UNKNOWN'}`);
}
