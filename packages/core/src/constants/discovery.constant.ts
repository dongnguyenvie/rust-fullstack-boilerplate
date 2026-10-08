import { PRODUCT_TIME_ZONE } from '../lib/time';
import { LookingFor, Pets } from '../enums/profile.enum';
import type { Interest } from './profile.constant';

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

/** DIS-101, DIS-103: how long a Boost runs and how much of a deck page it may lead. */
export const BOOST_RULES = {
  durationMinutes: 30,
  /** Share of a page (rounded down, min 1) that boosted members may lead. */
  pageShare: 0.3,
} as const;

/** DIS-30..33: windows and the anti-bot cap that applies to every tier. */
export const SWIPE_LIMITS = {
  /** DIS-30: the free like limit is per rolling window of this length. */
  likeWindowHours: 12,
  /** DIS-33: likes + super likes per rolling 24 h, any tier. */
  antiBotSendsPerDay: 1000,
  antiBotWindowHours: 24,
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
