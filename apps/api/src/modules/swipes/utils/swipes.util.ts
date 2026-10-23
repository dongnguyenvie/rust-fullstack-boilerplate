import { SwipeAction } from '@repo/core';
import type { Prisma, Swipe } from '@core/prisma/generated';
import { SwipeModel } from '../dtos/swipe.dto';
import type { SwipeEvent } from '../swipes.events';

// Shared by the swipe, limits and rewind services.

export const POSITIVE: string[] = [SwipeAction.LIKE, SwipeAction.SUPER_LIKE];

export interface Swiper {
  id: string;
  timeZone: string;
}

/** Serialises a member's swipes and rewinds so "the last swipe" is well defined (DIS-52). */
export async function lockSwiper(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  const key = `swipes:${userId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}

export function toSwipeOutput(swipe: Swipe): SwipeModel {
  return {
    id: swipe.id,
    targetId: swipe.targetId,
    action: swipe.action as SwipeAction,
    createdAt: swipe.createdAt,
  };
}

export function toEvent(swipe: Swipe, matchId: string | null): SwipeEvent {
  return {
    swipeId: swipe.id,
    swiperId: swipe.swiperId,
    targetId: swipe.targetId,
    action: swipe.action as SwipeAction,
    matchId,
    createdAt: swipe.createdAt,
  };
}
