/**
 * Profile field vocabularies shared by api, web and mobile; limits and catalogs are in
 * constants/profile.constant.ts (profile.md "Profile fields").
 */

/** PRO-36: what the member is looking for. */
export enum LookingFor {
  LONG_TERM = 'LONG_TERM',
  SHORT_TERM = 'SHORT_TERM',
  NEW_FRIENDS = 'NEW_FRIENDS',
  NOT_SURE = 'NOT_SURE',
}

/** PRO-80: lifestyle fields. Every one is optional; `null` is "prefer not to say" (PRO-82). */
export enum Smoking {
  NEVER = 'NEVER',
  SOCIALLY = 'SOCIALLY',
  REGULARLY = 'REGULARLY',
  TRYING_TO_QUIT = 'TRYING_TO_QUIT',
}

export enum Drinking {
  NEVER = 'NEVER',
  SOBER = 'SOBER',
  SOCIALLY = 'SOCIALLY',
  REGULARLY = 'REGULARLY',
}

export enum Workout {
  NEVER = 'NEVER',
  SOMETIMES = 'SOMETIMES',
  OFTEN = 'OFTEN',
  EVERY_DAY = 'EVERY_DAY',
}

export enum Pets {
  DOG = 'DOG',
  CAT = 'CAT',
  DOG_AND_CAT = 'DOG_AND_CAT',
  OTHER = 'OTHER',
  NONE = 'NONE',
  WANT_ONE = 'WANT_ONE',
  ALLERGIC = 'ALLERGIC',
}

export enum Diet {
  OMNIVORE = 'OMNIVORE',
  VEGETARIAN = 'VEGETARIAN',
  VEGAN = 'VEGAN',
  PESCATARIAN = 'PESCATARIAN',
  HALAL = 'HALAL',
  KOSHER = 'KOSHER',
  OTHER = 'OTHER',
}

export enum Zodiac {
  ARIES = 'ARIES',
  TAURUS = 'TAURUS',
  GEMINI = 'GEMINI',
  CANCER = 'CANCER',
  LEO = 'LEO',
  VIRGO = 'VIRGO',
  LIBRA = 'LIBRA',
  SCORPIO = 'SCORPIO',
  SAGITTARIUS = 'SAGITTARIUS',
  CAPRICORN = 'CAPRICORN',
  AQUARIUS = 'AQUARIUS',
  PISCES = 'PISCES',
}

export enum Religion {
  AGNOSTIC = 'AGNOSTIC',
  ATHEIST = 'ATHEIST',
  BUDDHIST = 'BUDDHIST',
  CATHOLIC = 'CATHOLIC',
  CHRISTIAN = 'CHRISTIAN',
  HINDU = 'HINDU',
  MUSLIM = 'MUSLIM',
  JEWISH = 'JEWISH',
  CAO_DAI = 'CAO_DAI',
  HOA_HAO = 'HOA_HAO',
  SPIRITUAL = 'SPIRITUAL',
  OTHER = 'OTHER',
}

/** PRO-160: where the callback sends the member back to. */
export enum OAuthClient {
  MOBILE = 'MOBILE',
  WEB = 'WEB',
}
