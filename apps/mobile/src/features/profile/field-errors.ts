import { findContactInfo, PROFILE_LIMITS, PROMPT_LIMITS, type TextRule } from '@repo/core';
import type { TFunction } from 'i18next';
import type { ProfileError } from './use-profile';

/** Profile fields an API error can point at (`field` on PRO-38a / PRO-74 errors). */
export type ProfileFieldName = 'bio' | 'jobTitle' | 'company' | 'school' | 'heightCm' | 'interests' | 'prompts' | `prompts.${number}`;

const CONTACT_RULES = new Set<string>(['PHONE', 'LINK', 'EMAIL', 'SOCIAL_HANDLE']);

/** PRO-70..73 message for a rule (`profile.errors.contact.<RULE>`). */
export function contactRuleMessage(t: TFunction, rule: TextRule | string): string {
  return t(`profile.errors.contact.${CONTACT_RULES.has(rule) ? rule : 'PHONE'}`);
}

/** Warning while typing; the API runs the same checker and decides (PRO-74). */
export function localContactWarning(t: TFunction, text: string): string | null {
  const rule = findContactInfo(text);
  return rule ? contactRuleMessage(t, rule) : null;
}

/** Splits a save error into the field it belongs to and its message; `field` null means a form-level error. */
export function profileErrorMessage(t: TFunction, error: ProfileError): { field: ProfileFieldName | null; message: string } {
  const field = (error.field ?? null) as ProfileFieldName | null;
  switch (error.code) {
    case 'TEXT_CONTACT_INFO':
      return { field, message: contactRuleMessage(t, error.rule ?? '') };
    case 'INVALID_PROFILE_FIELD':
      if (field === 'heightCm') {
        return { field, message: t('profile.errors.height', { min: PROFILE_LIMITS.heightMinCm, max: PROFILE_LIMITS.heightMaxCm }) };
      }
      if (field?.startsWith('prompts.')) return { field, message: t('profile.errors.promptAnswer', { max: PROMPT_LIMITS.answerMax }) };
      return { field, message: t('profile.errors.tooLong') };
    case 'INVALID_PROMPT':
      return { field: 'prompts', message: t('profile.errors.prompts', { max: PROMPT_LIMITS.answersMax }) };
    case 'INVALID_INTEREST':
      return { field: 'interests', message: t('profile.errors.interests', { max: PROFILE_LIMITS.interestsMax }) };
    case 'NETWORK':
      return { field: null, message: t('profile.errors.NETWORK') };
    case 'ENTITLEMENT_REQUIRED':
      return { field: null, message: t('profile.errors.ENTITLEMENT_REQUIRED') };
    default:
      return { field: null, message: t('profile.errors.UNKNOWN') };
  }
}
