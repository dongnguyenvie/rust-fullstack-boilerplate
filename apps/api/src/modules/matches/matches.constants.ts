/** Domain events (MAT-5, MAT-31). Notifications, chats and analytics listen. */
export const MATCH_EVENTS = {
  /** A mutual like created a match; emitted once per match, after commit. */
  created: 'match.created',
  /** A match ended (unmatch, block, deletion or ban); emitted once per match. */
  unmatched: 'match.unmatched',
  /** MAT-64: a member extended the expiry; notifications schedules the new reminder. */
  extended: 'match.extended',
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
  /** MAT-62: nobody wrote before `expires_at`. */
  EXPIRED = 'expired',
}

export const MATCH_ERRORS = {
  notFound: 'NOT_FOUND',
  entitlementRequired: 'ENTITLEMENT_REQUIRED',
  extendNotAllowed: 'EXTEND_NOT_ALLOWED',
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

/** MAT-60..65: expiring matches. */
export const MATCH_EXPIRY = {
  windowMs: 48 * 60 * 60 * 1000,
  extendMs: 24 * 60 * 60 * 1000,
  /** MAT-65: the reminder push goes out this long before `expires_at`. */
  reminderLeadMs: 3 * 60 * 60 * 1000,
  /** MAT-62: the backstop sweep ends at most this many due matches per run. */
  sweepBatch: 500,
} as const;

/** MAT-62: delayed job at `expires_at`; the job id carries the time so an extend gets a new job. */
export interface ExpireMatchJob {
  matchId: string;
  /** `expires_at` in ms when the job was scheduled. */
  expiresAt: number;
}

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
  /** MAT-60: null for a match that never expires. */
  expiresAt: Date | null;
}

/** MAT-64. */
export interface MatchExtendedEvent {
  matchId: string;
  userLowId: string;
  userHighId: string;
  extendedBy: string;
  expiresAt: Date;
}

export interface MatchUnmatchedEvent {
  matchId: string;
  userLowId: string;
  userHighId: string;
  /** Null for deletion and ban. */
  endedBy: string | null;
  reason: MatchEndedReason;
}
