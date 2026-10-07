import type { SwipeAction } from '@repo/core';

/**
 * Domain events, emitted after commit. Notifications (DIS-42 push) and
 * analytics listen; passes are never emitted (DIS-29, P3.3).
 */
export const SWIPE_EVENTS = {
  liked: 'swipes.liked',
  superLiked: 'swipes.superLiked',
  /** DIS-50: a like or super like was undone. A super-like push already sent is not recalled (DIS-54). */
  rewound: 'swipes.rewound',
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
