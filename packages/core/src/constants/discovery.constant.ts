import { PRODUCT_TIME_ZONE } from '../lib/time';
import { LookingFor, Pets, type Interest } from '../enums/profile.enum';

/** DIS-120: the daily Top Picks set. */
export const TOP_PICKS = {
  dailySize: 10,
  /** A set lives this long after it was made, so a late daily run leaves no gap. */
  ttlHours: 26,
  /** The daily run: 04:00 in this zone; the pick order is seeded with this zone's day. */
  refreshHour: 4,
  timeZone: PRODUCT_TIME_ZONE,
} as const;

/**
 * DIS-130: the extra filter of one Explore theme. Every listed condition must hold;
 * inside `interestsAny` / `petsAny` one match is enough, and the two together are OR-ed.
 */
export interface ExploreThemeFilter {
  lookingFor?: LookingFor;
  verified?: boolean;
  /** Shares at least one interest with the viewer. */
  sharedInterests?: boolean;
  interestsAny?: readonly Interest[];
  /** Lifestyle `pets` values (PRO-80); OR-ed with `interestsAny`. */
  petsAny?: readonly Pets[];
}

export const EXPLORE_THEME_KEYS = [
  'long_term',
  'new_friends',
  'short_term',
  'verified',
  'shared_interests',
  'travel',
  'foodies',
  'music_lovers',
  'fitness',
  'creatives',
  'gamers',
  'pet_lovers',
] as const;

export type ExploreThemeKey = (typeof EXPLORE_THEME_KEYS)[number];

/**
 * DIS-130: the Explore catalog, in display order. Labels live in each app's
 * EN / VI locale files: `discover.explore.themes.<key>` on web, `explore.themes.<key>` on mobile.
 */
export const EXPLORE_THEMES: Record<ExploreThemeKey, ExploreThemeFilter> = {
  long_term: { lookingFor: LookingFor.LONG_TERM },
  new_friends: { lookingFor: LookingFor.NEW_FRIENDS },
  short_term: { lookingFor: LookingFor.SHORT_TERM },
  verified: { verified: true },
  shared_interests: { sharedInterests: true },
  travel: { interestsAny: ['travel', 'hiking', 'camping', 'beach'] },
  foodies: { interestsAny: ['cooking', 'coffee', 'food', 'wine'] },
  music_lovers: { interestsAny: ['music', 'concerts', 'karaoke'] },
  fitness: { interestsAny: ['gym', 'running', 'yoga', 'football', 'badminton', 'swimming', 'cycling'] },
  creatives: { interestsAny: ['photography', 'art', 'writing', 'fashion'] },
  gamers: { interestsAny: ['gaming', 'anime', 'tech'] },
  pet_lovers: { interestsAny: ['pets'], petsAny: [Pets.DOG, Pets.CAT, Pets.DOG_AND_CAT] },
};

export function isExploreTheme(key: string): key is ExploreThemeKey {
  return (EXPLORE_THEME_KEYS as readonly string[]).includes(key);
}
