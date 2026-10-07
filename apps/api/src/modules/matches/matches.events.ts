import { MatchEndedReason } from './matches.constants';

/** Domain events (MAT-5, MAT-31). Notifications, chats and analytics listen. */
export const MATCH_EVENTS = {
  /** A mutual like created a match; emitted once per match, after commit. */
  created: 'matches.created',
  /** A match ended (unmatch, block, deletion or ban); emitted once per match. */
  unmatched: 'matches.unmatched',
  /** MAT-64: a member extended the expiry; notifications schedules the new reminder. */
  extended: 'matches.extended',
} as const;

/** GraphQL subscription topics on the Redis pub/sub. */
export const MATCH_TOPICS = {
  created: 'matches:created',
  removed: 'matches:removed',
} as const;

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
