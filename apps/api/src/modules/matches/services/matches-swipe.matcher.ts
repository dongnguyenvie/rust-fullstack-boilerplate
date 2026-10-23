import { Injectable } from '@nestjs/common';
import type { Match, Prisma, Swipe } from '@core/prisma/generated';
import { SwipeAction } from '@repo/core';
import type { SwipeMatcher, SwipeMatchRef } from '@modules/swipes';
import { MatchCreationService } from './match-creation.service';
import { canExtend, orderedPair, type MatchCreation } from '../utils/matches.util';

/** What the swipe response carries for a match; `SwipeMatchResolver` reads the extra fields (MAT-10). */
export interface MatchRef extends SwipeMatchRef {
  isSuperLike: boolean;
  /** The member the viewer matched with. */
  otherUserId: string;
  /** MAT-60..64: so the client shows the expiry ring from the swipe response. */
  expiresAt: Date | null;
  canExtend: boolean;
  /** Set when this swipe created the match; read by `afterCommit`. */
  creation?: MatchCreation;
}

/** Binds `SWIPE_MATCHER`: swipes call it inside the swipe transaction (MAT-1..3). */
@Injectable()
export class MatchesSwipeMatcher implements SwipeMatcher {
  constructor(private readonly matches: MatchCreationService) {}

  async onPositiveSwipe(tx: Prisma.TransactionClient, swipe: Swipe): Promise<MatchRef | null> {
    const creation = await this.matches.createIfMutual(
      tx,
      swipe.swiperId,
      swipe.targetId,
      swipe.action === SwipeAction.SUPER_LIKE,
    );
    if (!creation) return null;
    return { ...refOf(creation.match, swipe.swiperId), creation: creation.created ? creation : undefined };
  }

  async matchBetween(tx: Prisma.TransactionClient, userA: string, userB: string): Promise<MatchRef | null> {
    const { low, high } = orderedPair(userA, userB);
    const match = await tx.match.findUnique({
      where: { userLowId_userHighId: { userLowId: low, userHighId: high } },
    });
    return match ? refOf(match, userA) : null;
  }

  /** Side effects once the swipe transaction has committed (MAT-5). */
  async afterCommit(ref: SwipeMatchRef): Promise<void> {
    await this.matches.announce((ref as MatchRef).creation ?? null);
  }
}

function refOf(match: Match, viewerId: string): MatchRef {
  return {
    matchId: match.id,
    createdAt: match.createdAt,
    isSuperLike: match.isSuperLike,
    otherUserId: match.userLowId === viewerId ? match.userHighId : match.userLowId,
    expiresAt: match.expiresAt,
    canExtend: canExtend(match),
  };
}
