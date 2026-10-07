import { MAX_MEMBER_AGE, MIN_MEMBER_AGE } from '@repo/core';
import { OnboardingStep } from '~/graphql/graphql';

/** PRO-1: the steps in the order the API checks them. */
export const ONBOARDING_STEPS = [
  OnboardingStep.NAME,
  OnboardingStep.BIRTHDAY,
  OnboardingStep.GENDER,
  OnboardingStep.INTERESTED_IN,
  OnboardingStep.PHOTOS,
  OnboardingStep.LOCATION,
] as const;

export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number];

/** Same bounds as the API (PRO-3); the API stays the judge. */
export const FIRST_NAME_MAX = 30;
export const FIRST_NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} '-]*$/u;

/** P1.1 / PRO-4: below this the account is deleted; above the max the date is a typo. */
export const AGE_MIN = MIN_MEMBER_AGE;
export const AGE_MAX = MAX_MEMBER_AGE;

/** Whole years between a `YYYY-MM-DD` birthday and today, in UTC like the API. */
export function ageOn(birthday: string, today = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthday);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  let age = today.getUTCFullYear() - year;
  const beforeBirthday = today.getUTCMonth() + 1 < month || (today.getUTCMonth() + 1 === month && today.getUTCDate() < day);
  if (beforeBirthday) age -= 1;
  return age;
}

/** The device's IANA zone (PRO-12); the API defaults to UTC without it. */
export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}
