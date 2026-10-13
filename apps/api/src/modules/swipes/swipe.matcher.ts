import { Injectable } from '@nestjs/common';
import type { Prisma, Swipe } from '@core/prisma/generated';

/** The part of a match the swipe response and the rewind rule need. The matches module owns the rest (MAT-10). */
export interface SwipeMatchRef {
  matchId: string;
  createdAt: Date;
}

/**
 * MAT-1..3: match creation hook. Swipes call it inside the transaction that
 * inserts a like or super like; the matches module binds the real
 * implementation (pair advisory lock, on-conflict insert, conversation row).
 * Until then nobody matches.
 */
export const SWIPE_MATCHER = Symbol('SWIPE_MATCHER');

export interface SwipeMatcher {
  /** Called for `LIKE` / `SUPER_LIKE` in the insert transaction; returns the match when this swipe completes a pair. */
  onPositiveSwipe(tx: Prisma.TransactionClient, swipe: Swipe): Promise<SwipeMatchRef | null>;
  /** Any match between the pair, active or ended (DIS-53, DIS-27 replay). */
  matchBetween(tx: Prisma.TransactionClient, userA: string, userB: string): Promise<SwipeMatchRef | null>;
  /** After the swipe transaction committed: events and realtime for a match this swipe created (MAT-5). */
  afterCommit?(match: SwipeMatchRef): Promise<void>;
}

@Injectable()
export class NoSwipeMatcher implements SwipeMatcher {
  async onPositiveSwipe(): Promise<SwipeMatchRef | null> {
    return null;
  }

  async matchBetween(): Promise<SwipeMatchRef | null> {
    return null;
  }
}
