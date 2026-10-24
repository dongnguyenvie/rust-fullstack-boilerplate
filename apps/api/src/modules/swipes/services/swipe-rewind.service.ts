import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConsumableKind, PaidFeature, SuperLikeSource, SwipeAction, SwipeErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { BalanceService } from '@modules/subscriptions';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@core/entitlements/entitlement.port';
import type { RewindOutput } from '../dtos/rewind.output';
import { SwipeError } from '../swipes.errors';
import { SWIPE_EVENTS } from '../swipes.events';
import { SwipeAllowanceService } from './swipe-allowance.service';
import { SwipeLimitsService } from './swipe-limits.service';
import { lockSwiper, POSITIVE, toEvent, toSwipeOutput } from '../utils/swipes.util';

/**
 * Rewind (DIS-50..55): paid only, one level, never a swipe that made a match;
 * the allowance the swipe used goes back (DIS-35, DIS-54, SUB-45).
 */
@Injectable()
export class SwipeRewindService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly allowance: SwipeAllowanceService,
    private readonly events: EventEmitter2,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    private readonly balances: BalanceService,
    private readonly limits: SwipeLimitsService,
  ) {}

  /** DIS-50..55: undo the member's most recent swipe. */
  async rewind(userId: string): Promise<RewindOutput> {
    const swiper = await this.limits.swiper(userId);
    if (!(await this.entitlements.has(userId, PaidFeature.REWIND))) {
      throw new SwipeError(SwipeErrorCode.ENTITLEMENT_REQUIRED, { entitlement: PaidFeature.REWIND });
    }

    const swipe = await this.prisma.$transaction(async (tx) => {
      await lockSwiper(tx, userId);
      const last = await this.limits.rewindable(tx, userId);
      if (!last) throw new SwipeError(SwipeErrorCode.REWIND_NOT_ALLOWED);
      await tx.swipe.delete({ where: { id: last.id } });
      await tx.swipeRewind.create({
        data: {
          swipeId: last.id,
          swiperId: userId,
          targetId: last.targetId,
          action: last.action,
          swipedAt: last.createdAt,
        },
      });
      return last;
    });

    // DIS-35, DIS-54: give the allowance back.
    if (swipe.action === SwipeAction.LIKE) await this.allowance.refundLike(userId, swipe.targetId);
    if (swipe.action === SwipeAction.SUPER_LIKE) {
      // SUB-45: back to where it came from.
      if (swipe.superLikeSource === SuperLikeSource.PACK)
        await this.balances.restore(userId, ConsumableKind.SUPER_LIKES, swipe.targetId);
      else await this.allowance.refundSuperLike(userId, swiper.timeZone);
    }
    if (POSITIVE.includes(swipe.action)) {
      await this.allowance.refundSend(userId, swipe.targetId);
      this.events.emit(SWIPE_EVENTS.rewound, toEvent(swipe, null));
    }
    return { swipe: toSwipeOutput(swipe), limits: await this.limits.limitsFor(swiper, true) };
  }
}
