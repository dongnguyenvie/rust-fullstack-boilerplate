/** Domain events (MAT-5, MAT-31). Notifications, chats and analytics listen. */
export const MATCH_EVENTS = {
  /** A mutual like created a match; emitted once per match, after commit. */
  created: 'match.created',
  /** A match ended (unmatch, block, deletion or ban); emitted once per match. */
  unmatched: 'match.unmatched',
} as const;

/** GraphQL subscription topics on the Redis pub/sub. */
export const MATCH_TOPICS = {
  created: 'match.created',
  removed: 'match.removed',
} as const;

export enum MatchEndedReason {
  UNMATCH = 'unmatch',
  BLOCK = 'block',
  DELETED = 'deleted',
  BANNED = 'banned',
}

export const MATCH_ERRORS = {
  notFound: 'NOT_FOUND',
  entitlementRequired: 'ENTITLEMENT_REQUIRED',
} as const;
export type MatchErrorCode = (typeof MATCH_ERRORS)[keyof typeof MATCH_ERRORS];

/** MAT-22: matches per page. */
export const MATCHES_PAGE_SIZE = 30;
export const MATCHES_PAGE_MAX = 50;

/** MAT-12: cap on the unseen-match replay list. */
export const UNSEEN_MATCHES_MAX = 50;
/** MAT-28: Gold likes-you cards per page. */
export const LIKES_YOU_PAGE_SIZE = 20;
export const LIKES_YOU_PAGE_MAX = 50;
/** MAT-27: blurred tiles shown to members without the entitlement. */
export const LIKES_YOU_PREVIEW_COUNT = 10;
/** MAT-27: width of the server-made blur. */
export const LIKES_YOU_BLUR_WIDTH_PX = 48;
export const LIKES_YOU_BLUR_SIGMA = 8;

export interface MatchCreatedEvent {
  matchId: string;
  userLowId: string;
  userHighId: string;
  /** The member who swiped second and got the match in the swipe response. */
  secondSwiperId: string;
  /** The member who liked first; the one who gets the push and the realtime event. */
  firstSwiperId: string;
  isSuperLike: boolean;
  createdAt: Date;
}

export interface MatchUnmatchedEvent {
  matchId: string;
  userLowId: string;
  userHighId: string;
  /** Null for deletion and ban. */
  endedBy: string | null;
  reason: MatchEndedReason;
}
