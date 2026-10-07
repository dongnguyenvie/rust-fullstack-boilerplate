/**
 * Profile fields and discovery settings shared by api, web and mobile
 * (profile.md "Profile fields", "Discovery settings").
 */

/** PRO-36: what the member is looking for. */
export enum LookingFor {
  LONG_TERM = 'LONG_TERM',
  SHORT_TERM = 'SHORT_TERM',
  NEW_FRIENDS = 'NEW_FRIENDS',
  NOT_SURE = 'NOT_SURE',
}

/**
 * PRO-37: the fixed interest catalog. Keys are stored as-is; labels live in each
 * app's EN / VI locale files under `interests.<key>`.
 */
export const INTERESTS = [
  'travel',
  'hiking',
  'camping',
  'beach',
  'gym',
  'running',
  'yoga',
  'football',
  'badminton',
  'swimming',
  'cycling',
  'cooking',
  'coffee',
  'food',
  'wine',
  'music',
  'concerts',
  'karaoke',
  'movies',
  'anime',
  'reading',
  'writing',
  'photography',
  'art',
  'fashion',
  'gaming',
  'tech',
  'pets',
  'volunteering',
  'startups',
] as const;

export type Interest = (typeof INTERESTS)[number];

export function isInterest(key: string): key is Interest {
  return (INTERESTS as readonly string[]).includes(key);
}

/** PRO-30..35: profile field limits (characters, cm). */
export const PROFILE_LIMITS = {
  bioMax: 500,
  jobTitleMax: 50,
  companyMax: 50,
  schoolMax: 80,
  interestsMax: 5,
  heightMinCm: 120,
  heightMaxCm: 220,
} as const;

/** PRO-20: a profile holds 2–9 photos. */
export const PHOTO_LIMITS = {
  min: 2,
  max: 9,
} as const;

/** PRO-50..53: discovery settings bounds and defaults. `ageMax = 80` means "80 and over". */
export const DISCOVERY_LIMITS = {
  maxDistanceMinKm: 2,
  maxDistanceMaxKm: 160,
  maxDistanceDefaultKm: 80,
  ageMin: 18,
  ageMax: 80,
  /** Default range is own age ± this, clamped to ageMin..ageMax. */
  ageDefaultSpread: 5,
  widenWhenEmptyDefault: true,
} as const;

/** DIS-12: deck page size requested by clients and its server cap. */
export const DECK_PAGE = {
  default: 10,
  max: 40,
} as const;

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

/**
 * PRO-81: lifestyle fields in display order with their options. Clients render the
 * pickers and chips from this; labels live under `lifestyle.<field>.title` and
 * `lifestyle.<field>.options.<KEY>` in each app's locale files.
 */
export const LIFESTYLE_FIELDS = [
  { key: 'smoking', options: Object.values(Smoking) },
  { key: 'drinking', options: Object.values(Drinking) },
  { key: 'workout', options: Object.values(Workout) },
  { key: 'pets', options: Object.values(Pets) },
  { key: 'diet', options: Object.values(Diet) },
  { key: 'zodiac', options: Object.values(Zodiac) },
  { key: 'religion', options: Object.values(Religion) },
] as const;

export type LifestyleField = (typeof LIFESTYLE_FIELDS)[number]['key'];

export const LIFESTYLE_FIELD_KEYS = LIFESTYLE_FIELDS.map((f) => f.key) as LifestyleField[];

/**
 * The value of each lifestyle field; `null` when the member prefers not to say.
 * Values are the enum keys as string literals, so both the core enums and
 * GraphQL-generated unions fit.
 */
export type Lifestyle = {
  smoking: `${Smoking}` | null;
  drinking: `${Drinking}` | null;
  workout: `${Workout}` | null;
  pets: `${Pets}` | null;
  diet: `${Diet}` | null;
  zodiac: `${Zodiac}` | null;
  religion: `${Religion}` | null;
};
