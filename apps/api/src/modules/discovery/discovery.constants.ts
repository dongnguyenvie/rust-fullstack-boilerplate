/** Error codes from discovery.md that the discovery module raises. */
export const DISCOVERY_ERRORS = {
  locationRequired: 'LOCATION_REQUIRED',
  onboardingRequired: 'ONBOARDING_REQUIRED',
  profilePaused: 'PROFILE_PAUSED',
  /** DIS-101: a Boost is still running. */
  boostActive: 'BOOST_ACTIVE',
  /** DIS-101: this month's plan Boosts are spent, or the plan has none. */
  noBoostsLeft: 'NO_BOOSTS_LEFT',
} as const;

export type DiscoveryErrorCode = (typeof DISCOVERY_ERRORS)[keyof typeof DISCOVERY_ERRORS];

export const DECK_PAGE_DEFAULT = 10;
export const DECK_PAGE_MAX = 40;

/** DIS-2: a candidate was active within this many days. */
export const ACTIVE_WITHIN_DAYS = 30;
/** DIS-2 (ticket NOL-32): approved photos a candidate needs to enter a deck. */
export const MIN_APPROVED_PHOTOS = 2;

/** Distance cap for the viewer's own range, also the cap of PRO-50. */
export const MAX_DISTANCE_KM = 160;
/** Auto-widen: distance multipliers tried in order, each clamped to the cap. */
export const WIDEN_DISTANCE_FACTORS = [1.5, 2, 3] as const;
/** Auto-widen: after the distance cap, the viewer's age range grows by this many years each side. */
export const WIDEN_AGE_YEARS = 2;
export const AGE_FLOOR = 18;
/** PRO-51: `80` means "80 and over". */
export const AGE_OPEN_ENDED = 80;

/** PRO-40: the own-card preview always reads "1 km away". */
export const PREVIEW_DISTANCE_KM = 1;

/** Served card ids are remembered this long so a refetch does not repeat unswiped cards. */
export const SERVED_TTL_S = 30 * 60;
/** Upper bound on remembered ids per viewer. */
export const SERVED_MAX = 500;

/** Share of the viewer's likers that jump to the front; the rest mix into the normal order. */
export const LIKED_YOU_FRONT_SHARE = 0.5;
/** Distance jitter: effective distance = km × (1 − J/2 … 1 + J/2). */
export const DISTANCE_JITTER = 0.4;

/** Mean Earth radius for haversine, km. */
export const EARTH_RADIUS_KM = 6371.0088;
/** Km per degree of latitude, for the bounding box. */
export const KM_PER_DEGREE = 111.32;

export const servedKey = (viewerId: string) => `discovery:served:${viewerId}`;
