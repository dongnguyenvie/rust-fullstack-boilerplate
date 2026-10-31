import { findContactInfo, PROFILE_LIMITS, PROMPT_LIMITS, type TextRule } from '@repo/core';
import type { TFunction } from 'i18next';
import { errorMessage } from '@/core/api';
import type { ProfileError } from './profile-error';

/** Profile fields an API error can point at (`field` on PRO-38a / PRO-74 errors). */
export type ProfileFieldName =
  'bio' | 'jobTitle' | 'company' | 'school' | 'heightCm' | 'interests' | 'prompts' | `prompts.${number}`;

const CONTACT_RULES = new Set<string>(['PHONE', 'LINK', 'EMAIL', 'SOCIAL_HANDLE']);

/** PRO-70..73 message for a rule (`profile.fieldErrors.contact.<RULE>`). */
function contactRuleMessage(t: TFunction, rule: TextRule | string): string {
  return t(`profile.fieldErrors.contact.${CONTACT_RULES.has(rule) ? rule : 'PHONE'}`);
}

/** Warning while typing; the API runs the same checker and decides (PRO-74). */
export function localContactWarning(t: TFunction, text: string): string | null {
  const rule = findContactInfo(text);
  return rule ? contactRuleMessage(t, rule) : null;
}

/** The first problem `errors` entry; `value` carries the matched rule of a contact-info refusal. */
function firstDetail(error: ProfileError): { location?: string; value?: unknown } | undefined {
  return error.fieldErrors?.[0];
}

/** Splits a save error into the field it belongs to and its message; `field` null means a form-level error. */
export function profileErrorMessage(
  t: TFunction,
  error: ProfileError,
): { field: ProfileFieldName | null; message: string } {
  const detail = firstDetail(error);
  const field = (detail?.location ?? null) as ProfileFieldName | null;
  switch (error.code) {
    case 'TEXT_CONTACT_INFO':
      return { field, message: contactRuleMessage(t, typeof detail?.value === 'string' ? detail.value : '') };
    case 'INVALID_PROFILE_FIELD':
      if (field === 'heightCm') {
        return {
          field,
          message: t('profile.fieldErrors.height', {
            min: PROFILE_LIMITS.heightMinCm,
            max: PROFILE_LIMITS.heightMaxCm,
          }),
        };
      }
      if (field?.startsWith('prompts.'))
        return { field, message: t('profile.fieldErrors.promptAnswer', { max: PROMPT_LIMITS.answerMax }) };
      return { field, message: t('profile.fieldErrors.tooLong') };
    case 'INVALID_PROMPT':
      return {
        field: 'prompts',
        message: t('profile.fieldErrors.prompts', { max: PROMPT_LIMITS.answersMax }),
      };
    case 'INVALID_INTEREST':
      return {
        field: 'interests',
        message: t('profile.fieldErrors.interests', { max: PROFILE_LIMITS.interestsMax }),
      };
    default:
      return { field: null, message: errorMessage(t, 'profile', error) };
  }
}
