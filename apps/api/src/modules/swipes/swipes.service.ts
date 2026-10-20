import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import {
  ConsumableKind,
  dayjs,
  PaidFeature,
  MemberStatus,
  QuotaKind,
  SENT_LIKES_DAYS,
  SuperLikeSource,
  SwipeAction,
  SwipeErrorCode,
  PhotoModerationStatus,
} from '@repo/core';
import type { Prisma, Swipe } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { MIN_APPROVED_PHOTOS } from '@modules/discovery';
import { BLOCK_CHECKER, type BlockChecker, ProfilesService } from '@modules/profiles';
import { BalanceService } from '@modules/subscriptions/consumables/balance.service';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import { SentLike, SwipeLimits, SwipeMatch, SwipeModel } from './dtos/swipe.dto';
import type { RewindOutput } from './dtos/rewind.output';
import type { SentLikesOutput } from './dtos/sent-likes.output';
import type { SwipeOutput } from './dtos/swipe.output';
import { SENT_LIKES_PAGE_MAX, SENT_LIKES_PAGE_SIZE } from './swipes.constants';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@modules/subscriptions/entitlements';
import { tryDecodeCursor } from '@shared/pagination/cursor';
import { paginate } from '@shared/pagination/paginate';
import { SwipeError } from './swipes.errors';
import { SwipeAllowanceService } from './services/swipe-allowance.service';
import { SWIPE_GUARD, type SwipeGuard } from './swipe.guard';
import { SWIPE_MATCHER, type SwipeMatcher } from './swipe.matcher';
import { SWIPE_EVENTS, type SwipeEvent } from './swipes.events';

const POSITIVE: string[] = [SwipeAction.LIKE, SwipeAction.SUPER_LIKE];

interface Reservation {
  refund: () => Promise<void>;
  superLikeSource: SuperLikeSource | null;
  priority: boolean;
}

interface Swiper {
  id: string;
  timeZone: string;
}

/**
 * Like, pass and super like (DIS-25..29), the free like limit (DIS-30..35),
 * super likes (DIS-40..43) and rewind (DIS-50..55). Match creation is the
 * matches module's, through `SWIPE_MATCHER`; plan values come from
 * `ENTITLEMENT_SERVICE`.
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
    private readonly profiles: ProfilesService,
  ) {}

  async swipe(userId: string, targetId: string, action: SwipeAction): Promise<SwipeOutput> {
    if (targetId === userId) throw new SwipeError(SwipeErrorCode.NOT_FOUND);
    const swiper = await this.swiper(userId);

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
      limits: await this.limitsFor(swiper, action === SwipeAction.PASS),
    };
  }

  async swipeLimits(userId: string): Promise<SwipeLimits> {
    return this.limitsFor(await this.swiper(userId));
  }

  /** DIS-50..55: undo the member's most recent swipe. */
  async rewind(userId: string): Promise<RewindOutput> {
    const swiper = await this.swiper(userId);
    if (!(await this.entitlements.has(userId, PaidFeature.REWIND))) {
      throw new SwipeError(SwipeErrorCode.ENTITLEMENT_REQUIRED, { entitlement: PaidFeature.REWIND });
    }

    const swipe = await this.prisma.$transaction(async (tx) => {
      await lockSwiper(tx, userId);
      const last = await this.rewindable(tx, userId);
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
    return { swipe: toSwipeOutput(swipe), limits: await this.limitsFor(swiper, true) };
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
    return { swipe: toSwipeOutput(existing), match, limits: await this.limitsFor(swiper) };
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

  /** SUB-40: likes the member sent in the last 7 days that are still waiting for an answer. */
  async sentLikes(
    userId: string,
    first = SENT_LIKES_PAGE_SIZE,
    after?: string | null,
  ): Promise<SentLikesOutput> {
    if (!(await this.entitlements.has(userId, PaidFeature.SENT_LIKES))) {
      throw new SwipeError(SwipeErrorCode.ENTITLEMENT_REQUIRED, { entitlement: PaidFeature.SENT_LIKES });
    }
    const size = Math.min(Math.max(Math.trunc(first) || SENT_LIKES_PAGE_SIZE, 1), SENT_LIKES_PAGE_MAX);
    const cursor = decodeSentCursor(after);
    const since = dayjs().subtract(SENT_LIKES_DAYS, 'day').toDate();
    const rows = await this.prisma.$queryRaw<{ target_id: string; action: string; created_at: Date }[]>`
      SELECT s.target_id, s.action, s.created_at
      FROM swipes s
      JOIN users u ON u.id = s.target_id AND u.status = 'ACTIVE' AND u.deleted_at IS NULL
      WHERE s.swiper_id = ${userId}::uuid
        AND s.action IN ('LIKE', 'SUPER_LIKE')
        AND s.created_at >= ${since}
        AND NOT EXISTS (
          SELECT 1 FROM matches m
          WHERE m.user_low_id = LEAST(s.target_id, ${userId}::uuid) AND m.user_high_id = GREATEST(s.target_id, ${userId}::uuid)
        )
      ORDER BY s.created_at DESC, s.target_id DESC
      LIMIT 500`;
    const blocked = await this.blocks.blockedAmong(
      userId,
      rows.map((r) => r.target_id),
    );
    const visible = rows.filter((r) => !blocked.has(r.target_id));
    const start = cursor
      ? visible.findIndex(
          (r) =>
            r.created_at < cursor.at ||
            (r.created_at.getTime() === cursor.at.getTime() && r.target_id < cursor.id),
        )
      : 0;
    const { data: slice, pageInfo } = paginate(start < 0 ? [] : visible.slice(start, start + size + 1), {
      first: size,
      after,
      cursorOf: (r) => sentCursor(r.created_at, r.target_id),
    });
    const profiles = await this.profiles.publicProfiles(
      userId,
      slice.map((r) => r.target_id),
    );
    const items: SentLike[] = [];
    for (const r of slice) {
      const profile = profiles.get(r.target_id);
      if (profile)
        items.push({ profile, isSuperLike: r.action === SwipeAction.SUPER_LIKE, likedAt: r.created_at });
    }
    return { data: items, pageInfo };
  }

  /**
   * DIS-36. `bestEffort` is for a response whose write needed no Redis (a pass,
   * a rewind, DIS-38): Redis down then reads as nothing used instead of failing
   * a swipe that is already stored. Likes still fail closed when they are sent.
   */
  private async limitsFor(swiper: Swiper, bestEffort = false): Promise<SwipeLimits> {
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
  private async rewindable(tx: Prisma.TransactionClient, userId: string): Promise<Swipe | null> {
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
  private async swiper(userId: string): Promise<Swiper> {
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

/** Serialises a member's swipes and rewinds so "the last swipe" is well defined (DIS-52). */
async function lockSwiper(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  const key = `swipes:${userId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}

function toSwipeOutput(swipe: Swipe): SwipeModel {
  return {
    id: swipe.id,
    targetId: swipe.targetId,
    action: swipe.action as SwipeAction,
    createdAt: swipe.createdAt,
  };
}

function toEvent(swipe: Swipe, matchId: string | null): SwipeEvent {
  return {
    swipeId: swipe.id,
    swiperId: swipe.swiperId,
    targetId: swipe.targetId,
    action: swipe.action as SwipeAction,
    matchId,
    createdAt: swipe.createdAt,
  };
}

function sentCursor(at: Date, id: string): { t: string; id: string } {
  return { t: at.toISOString(), id };
}

/** A malformed cursor restarts the list. */
function decodeSentCursor(raw?: string | null): { at: Date; id: string } | null {
  const value = tryDecodeCursor<{ t: string; id: string }>(raw);
  const at = value?.t ? new Date(value.t) : null;
  return at && !Number.isNaN(at.getTime()) && typeof value?.id === 'string' ? { at, id: value.id } : null;
}

function isUnavailable(error: unknown): boolean {
  return error instanceof SwipeError && error.code === SwipeErrorCode.TEMPORARILY_UNAVAILABLE;
}

/** `retryAfterSeconds` of a `RATE_LIMITED` refusal: whole seconds until `resetsAt`, at least 1. */
function secondsUntil(resetsAt: Date, now: Date): number {
  return Math.max(1, Math.ceil((resetsAt.getTime() - now.getTime()) / 1000));
}
