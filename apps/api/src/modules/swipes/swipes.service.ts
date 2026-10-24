import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import {
  ConsumableKind,
  PaidFeature,
  MemberStatus,
  QuotaKind,
  SuperLikeSource,
  SwipeAction,
  SwipeErrorCode,
  PhotoModerationStatus,
} from '@repo/core';
import type { Swipe } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { MIN_APPROVED_PHOTOS } from '@modules/discovery';
import { BLOCK_CHECKER, type BlockChecker } from '@modules/profiles';
import { BalanceService } from '@modules/subscriptions';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users';
import { SwipeMatch } from './dtos/swipe.dto';
import type { SwipeOutput } from './dtos/swipe.output';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@core/entitlements/entitlement.port';
import { SwipeError } from './swipes.errors';
import { SwipeAllowanceService } from './services/swipe-allowance.service';
import { SwipeLimitsService } from './services/swipe-limits.service';
import { lockSwiper, POSITIVE, type Swiper, toEvent, toSwipeOutput } from './utils/swipes.util';
import { SWIPE_GUARD, type SwipeGuard } from './swipe.guard';
import { SWIPE_MATCHER, type SwipeMatcher } from './swipe.matcher';
import { SWIPE_EVENTS } from './swipes.events';

interface Reservation {
  refund: () => Promise<void>;
  superLikeSource: SuperLikeSource | null;
  priority: boolean;
}

/**
 * Like, pass and super like (DIS-25..29), the free like limit (DIS-30..35) and
 * super likes (DIS-40..43) as they are spent, the swiped set (DIS-3) and the
 * purge (ACC-61). Match creation is the matches module's, through
 * `SWIPE_MATCHER`; plan values come from `ENTITLEMENT_SERVICE`. The limits
 * read is `SwipeLimitsService`, rewind (DIS-50..55) `SwipeRewindService`, sent
 * likes (SUB-40) `SentLikesService`.
 */
@Injectable()
export class SwipesService {
  private readonly logger = new Logger(SwipesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly allowance: SwipeAllowanceService,
    private readonly events: EventEmitter2,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
    @Inject(SWIPE_MATCHER) private readonly matcher: SwipeMatcher,
    @Inject(SWIPE_GUARD) private readonly guard: SwipeGuard,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    private readonly balances: BalanceService,
    private readonly limits: SwipeLimitsService,
  ) {}

  async swipe(userId: string, targetId: string, action: SwipeAction): Promise<SwipeOutput> {
    if (targetId === userId) throw new SwipeError(SwipeErrorCode.NOT_FOUND);
    const swiper = await this.limits.swiper(userId);

    const existing = await this.findSwipe(userId, targetId);
    if (existing) return this.replay(swiper, existing, action);

    await this.assertTarget(userId, targetId);
    const now = new Date();
    // SAF-24, SAF-27: hard caps on every swipe, passes included.
    const slowDownUntil = await this.guard.consume(userId, now);
    if (slowDownUntil) {
      throw new SwipeError(SwipeErrorCode.RATE_LIMITED, {
        resetsAt: slowDownUntil,
        retryAfterSeconds: secondsUntil(slowDownUntil, now),
      });
    }
    const { refund, superLikeSource, priority } = await this.reserve(swiper, targetId, action, now);

    let swipe: Swipe;
    let match: SwipeMatch | null;
    try {
      ({ swipe, match } = await this.prisma.$transaction(async (tx) => {
        await lockSwiper(tx, userId);
        const row = await tx.swipe.create({
          data: { swiperId: userId, targetId, action, isPriority: priority, superLikeSource, createdAt: now },
        });
        const made = POSITIVE.includes(action) ? await this.matcher.onPositiveSwipe(tx, row) : null;
        return { swipe: row, match: made };
      }));
    } catch (error) {
      await refund();
      if (!isUniqueViolation(error)) throw error;
      // DIS-27: a concurrent identical request won the insert.
      const winner = await this.findSwipe(userId, targetId);
      if (!winner) throw error;
      return this.replay(swiper, winner, action);
    }

    if (match) await this.matcher.afterCommit?.(match);
    this.emit(swipe, match?.matchId ?? null);
    return {
      swipe: toSwipeOutput(swipe),
      match,
      limits: await this.limits.limitsFor(swiper, action === SwipeAction.PASS),
    };
  }

  /** The subset of `candidateIds` that `viewerId` has swiped (DIS-3). One query for the whole batch. */
  async swipedAmong(viewerId: string, candidateIds: string[]): Promise<Set<string>> {
    if (!candidateIds.length) return new Set();
    const rows = await this.prisma.swipe.findMany({
      where: { swiperId: viewerId, targetId: { in: candidateIds } },
      select: { targetId: true },
    });
    return new Set(rows.map((r) => r.targetId));
  }

  /** ACC-61: the purge removes swipes sent and received. */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      const either = { OR: [{ swiperId: userId }, { targetId: userId }] };
      await this.prisma.$transaction([
        this.prisma.swipe.deleteMany({ where: either }),
        this.prisma.swipeRewind.deleteMany({ where: either }),
      ]);
    } catch (error) {
      this.logger.error(`Swipe purge for ${userId} failed: ${(error as Error).message}`);
    }
  }

  private findSwipe(swiperId: string, targetId: string) {
    return this.prisma.swipe.findUnique({ where: { swiperId_targetId: { swiperId, targetId } } });
  }

  /** DIS-27: the same action again returns the original result and uses no allowance; another action is refused. */
  private async replay(swiper: Swiper, existing: Swipe, action: SwipeAction): Promise<SwipeOutput> {
    if (existing.action !== action)
      throw new SwipeError(SwipeErrorCode.ALREADY_SWIPED, { action: existing.action });
    const match = POSITIVE.includes(existing.action)
      ? await this.matcher.matchBetween(this.prisma, swiper.id, existing.targetId)
      : null;
    return { swipe: toSwipeOutput(existing), match, limits: await this.limits.limitsFor(swiper) };
  }

  /** Takes the like / super-like / anti-bot allowance and returns how to give it back. Passes are free (DIS-30). */
  private async reserve(
    swiper: Swiper,
    targetId: string,
    action: SwipeAction,
    now: Date,
  ): Promise<Reservation> {
    if (action === SwipeAction.PASS)
      return { refund: async () => undefined, superLikeSource: null, priority: false };
    const userId = swiper.id;

    const botResetsAt = await this.allowance.reserveSend(userId, targetId, now);
    if (botResetsAt) {
      throw new SwipeError(SwipeErrorCode.RATE_LIMITED, {
        resetsAt: botResetsAt,
        retryAfterSeconds: secondsUntil(botResetsAt, now),
      });
    }
    // SUB-39: stored on the swipe, so a lapsed plan does not change past likes.
    const priority = await this.entitlements.has(userId, PaidFeature.PRIORITY_LIKES);

    if (action === SwipeAction.LIKE) {
      const limit = await this.entitlements.quota(userId, QuotaKind.LIKES);
      const resetsAt = await this.allowance.reserveLike(userId, targetId, limit, now);
      if (resetsAt) {
        await this.allowance.refundSend(userId, targetId);
        throw new SwipeError(SwipeErrorCode.LIKE_LIMIT_REACHED, { resetsAt });
      }
      return {
        refund: async () => {
          await Promise.all([
            this.allowance.refundLike(userId, targetId),
            this.allowance.refundSend(userId, targetId),
          ]);
        },
        superLikeSource: null,
        priority,
      };
    }

    // SUB-44: the plan's daily allowance first, then the purchased balance.
    const limit = (await this.entitlements.quota(userId, QuotaKind.SUPER_LIKES)) ?? Number.MAX_SAFE_INTEGER;
    let source = SuperLikeSource.PLAN;
    if (!(await this.allowance.reserveSuperLike(userId, swiper.timeZone, limit, now))) {
      if (!(await this.balances.spend(userId, ConsumableKind.SUPER_LIKES, targetId))) {
        await this.allowance.refundSend(userId, targetId);
        throw new SwipeError(SwipeErrorCode.SUPER_LIKE_LIMIT_REACHED, {
          resetsAt: this.allowance.nextLocalMidnight(swiper.timeZone, now),
        });
      }
      source = SuperLikeSource.PACK;
    }
    return {
      refund: async () => {
        await Promise.all([
          source === SuperLikeSource.PACK
            ? this.balances.restore(userId, ConsumableKind.SUPER_LIKES, targetId)
            : this.allowance.refundSuperLike(userId, swiper.timeZone, now),
          this.allowance.refundSend(userId, targetId),
        ]);
      },
      superLikeSource: source,
      priority,
    };
  }

  /**
   * DIS-26: the target is an active, onboarded member who is not a blocked pair
   * with the swiper, and either a deck candidate (DIS-2 photos and location;
   * the 30-day activity rule is the deck's alone) or
   * someone who liked the swiper (likes-you). Anything else is `NOT_FOUND` (P3.4).
   */
  private async assertTarget(userId: string, targetId: string): Promise<void> {
    const [target, blocked] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: targetId },
        select: { status: true, onboardingCompletedAt: true, lat: true, lng: true },
      }),
      this.blocks.blockedAmong(userId, [targetId]),
    ]);
    if (
      !target ||
      target.status !== MemberStatus.ACTIVE ||
      !target.onboardingCompletedAt ||
      blocked.has(targetId)
    ) {
      throw new SwipeError(SwipeErrorCode.NOT_FOUND);
    }

    const likedMe = await this.prisma.swipe.findFirst({
      where: { swiperId: targetId, targetId: userId, action: { in: POSITIVE } },
      select: { id: true },
    });
    if (likedMe) return;

    const approved = await this.prisma.photo.count({
      where: { userId: targetId, deletedAt: null, moderationStatus: PhotoModerationStatus.APPROVED },
    });
    if (target.lat == null || target.lng == null || approved < MIN_APPROVED_PHOTOS) {
      throw new SwipeError(SwipeErrorCode.NOT_FOUND);
    }
  }

  private emit(swipe: Swipe, matchId: string | null): void {
    if (swipe.action === SwipeAction.LIKE) this.events.emit(SWIPE_EVENTS.liked, toEvent(swipe, matchId));
    if (swipe.action === SwipeAction.SUPER_LIKE)
      this.events.emit(SWIPE_EVENTS.superLiked, toEvent(swipe, matchId));
  }
}

/** `retryAfterSeconds` of a `RATE_LIMITED` refusal: whole seconds until `resetsAt`, at least 1. */
function secondsUntil(resetsAt: Date, now: Date): number {
  return Math.max(1, Math.ceil((resetsAt.getTime() - now.getTime()) / 1000));
}
