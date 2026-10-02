import type { SwipeAction } from '@repo/core';

/** Error codes from discovery.md that the swipes module raises. */
export const SWIPE_ERRORS = {
  onboardingRequired: 'ONBOARDING_REQUIRED',
  locationRequired: 'LOCATION_REQUIRED',
  profilePaused: 'PROFILE_PAUSED',
  notFound: 'NOT_FOUND',
  alreadySwiped: 'ALREADY_SWIPED',
  likeLimitReached: 'LIKE_LIMIT_REACHED',
  superLikeLimitReached: 'SUPER_LIKE_LIMIT_REACHED',
  rateLimited: 'RATE_LIMITED',
  entitlementRequired: 'ENTITLEMENT_REQUIRED',
  rewindNotAllowed: 'REWIND_NOT_ALLOWED',
  /** DIS-38: Redis (allowance counters) is unreachable. */
  temporarilyUnavailable: 'TEMPORARILY_UNAVAILABLE',
} as const;

export type SwipeErrorCode = (typeof SWIPE_ERRORS)[keyof typeof SWIPE_ERRORS];

/**
 * Domain events, emitted after commit. Notifications (DIS-42 push) and
 * analytics listen; passes are never emitted (DIS-29, P3.3).
 */
export const SWIPE_EVENTS = {
  liked: 'swipe.liked',
  superLiked: 'swipe.superLiked',
  /** DIS-50: a like or super like was undone. A super-like push already sent is not recalled (DIS-54). */
  rewound: 'swipe.rewound',
} as const;

export interface SwipeEvent {
  swipeId: string;
  swiperId: string;
  targetId: string;
  action: SwipeAction;
  /** Set when this swipe completed a match (MAT-1). */
  matchId: string | null;
  createdAt: Date;
}
