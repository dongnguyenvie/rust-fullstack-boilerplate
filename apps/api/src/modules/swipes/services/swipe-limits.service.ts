import { Inject, Injectable } from '@nestjs/common';
import { ConsumableKind, PaidFeature, MemberStatus, QuotaKind, SwipeErrorCode } from '@repo/core';
import type { Prisma, Swipe } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { BalanceService } from '@modules/subscriptions';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@core/entitlements/entitlement.port';
import { SwipeLimits } from '../dtos/swipe.dto';
import { SwipeError } from '../swipes.errors';
import { SWIPE_MATCHER, type SwipeMatcher } from '../swipe.matcher';
import { SwipeAllowanceService } from './swipe-allowance.service';
import type { Swiper } from '../utils/swipes.util';

/**
 * Who may swipe (DIS-1, DIS-24), the limits every swipe response carries
 * (DIS-32, DIS-36, DIS-41) and the rewind rule (DIS-50..53) that `canRewind`
 * and `SwipeRewindService` share. Plan values come from `ENTITLEMENT_SERVICE`.
 */
@Injectable()
export class SwipeLimitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly allowance: SwipeAllowanceService,
    @Inject(SWIPE_MATCHER) private readonly matcher: SwipeMatcher,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    private readonly balances: BalanceService,
  ) {}

  async swipeLimits(userId: string): Promise<SwipeLimits> {
    return this.limitsFor(await this.swiper(userId));
  }

  /**
   * DIS-36. `bestEffort` is for a response whose write needed no Redis (a pass,
   * a rewind, DIS-38): Redis down then reads as nothing used instead of failing
   * a swipe that is already stored. Likes still fail closed when they are sent.
   */
  async limitsFor(swiper: Swiper, bestEffort = false): Promise<SwipeLimits> {
    const now = new Date();
    const read = <T>(call: Promise<T>, fallback: T): Promise<T> =>
      bestEffort
        ? call.catch((error: unknown) => (isUnavailable(error) ? fallback : Promise.reject(error)))
        : call;
    const [likeLimit, superLimit, rewindPlan] = await Promise.all([
      this.entitlements.quota(swiper.id, QuotaKind.LIKES),
      this.entitlements.quota(swiper.id, QuotaKind.SUPER_LIKES),
      this.entitlements.has(swiper.id, PaidFeature.REWIND),
    ]);
    const [likes, superUsed, superBalance, rewindable] = await Promise.all([
      likeLimit === null
        ? null
        : read(this.allowance.likeWindow(swiper.id, now), { used: 0, oldestExpiresAt: null }),
      read(this.allowance.superLikesUsed(swiper.id, swiper.timeZone, now), 0),
      this.balances.balance(swiper.id, ConsumableKind.SUPER_LIKES),
      rewindPlan ? this.rewindable(this.prisma, swiper.id) : null,
    ]);

    const likesRemaining = likeLimit === null || !likes ? null : Math.max(0, likeLimit - likes.used);
    return {
      likesRemaining,
      likesResetAt:
        likesRemaining === null || likesRemaining === likeLimit ? null : (likes?.oldestExpiresAt ?? null),
      superLikesRemaining: superLimit === null ? null : Math.max(0, superLimit - superUsed),
      superLikesResetAt: this.allowance.nextLocalMidnight(swiper.timeZone, now),
      superLikesBalance: superBalance,
      canRewind: !!rewindable,
    };
  }

  /**
   * DIS-50..53: the most recent swipe, if it was made after the last rewind
   * (one level only) and the pair has no match.
   */
  async rewindable(tx: Prisma.TransactionClient, userId: string): Promise<Swipe | null> {
    const [last, fence] = await Promise.all([
      tx.swipe.findFirst({ where: { swiperId: userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }),
      tx.swipeRewind.findFirst({
        where: { swiperId: userId },
        orderBy: { undoneAt: 'desc' },
        select: { undoneAt: true },
      }),
    ]);
    if (!last || (fence && last.createdAt <= fence.undoneAt)) return null;
    if (await this.matcher.matchBetween(tx, userId, last.targetId)) return null;
    return last;
  }

  /** DIS-1, DIS-24: only an active member with a stored location swipes. */
  async swiper(userId: string): Promise<Swiper> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, lat: true, lng: true, timeZone: true },
    });
    if (!user || user.status === MemberStatus.DELETED) throw new SwipeError(SwipeErrorCode.NOT_FOUND);
    if (user.status === MemberStatus.ONBOARDING) throw new SwipeError(SwipeErrorCode.ONBOARDING_REQUIRED);
    if (user.status === MemberStatus.PAUSED) throw new SwipeError(SwipeErrorCode.PROFILE_PAUSED);
    if (user.status !== MemberStatus.ACTIVE) throw new SwipeError(SwipeErrorCode.NOT_FOUND);
    if (user.lat == null || user.lng == null) throw new SwipeError(SwipeErrorCode.LOCATION_REQUIRED);
    return { id: user.id, timeZone: user.timeZone };
  }
}

function isUnavailable(error: unknown): boolean {
  return error instanceof SwipeError && error.code === SwipeErrorCode.TEMPORARILY_UNAVAILABLE;
}
