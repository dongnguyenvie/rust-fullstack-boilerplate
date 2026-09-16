/**
 * Member onboarding enums (MemberStatus lives in auth.enum) (accounts.md, profile.md).
 * Stored as strings in the database and exposed as GraphQL enums by the API.
 */

/** PRO-5 / PRO-6: a member's gender and the genders they want to meet. */
export enum Gender {
  WOMAN = 'WOMAN',
  MAN = 'MAN',
  NONBINARY = 'NONBINARY',
}

/** PRO-1: onboarding steps in order; `DONE` once every step is complete. */
export enum OnboardingStep {
  NAME = 'NAME',
  BIRTHDAY = 'BIRTHDAY',
  GENDER = 'GENDER',
  INTERESTED_IN = 'INTERESTED_IN',
  PHOTOS = 'PHOTOS',
  LOCATION = 'LOCATION',
  DONE = 'DONE',
}

/** UI and email language; default `EN` (SUMMARY decision 4). */
export enum Locale {
  EN = 'en',
  VI = 'vi',
}

export const DEFAULT_LOCALE = Locale.EN;

/** P1.1: minimum member age. PRO-4: oldest accepted age. */
export const MIN_MEMBER_AGE = 18;
export const MAX_MEMBER_AGE = 100;

