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
