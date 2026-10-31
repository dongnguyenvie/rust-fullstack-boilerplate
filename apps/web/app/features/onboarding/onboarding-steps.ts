import { OnboardingStep } from '@repo/core';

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

/** The device's IANA zone (PRO-12); the API defaults to UTC without it. */
export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    // No Intl time zone support: the API falls back to UTC.
    return undefined;
  }
}
