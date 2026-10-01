import { Inject, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { BOOST_RULES, BoostSource, ConsumableKind, dayjs, MemberStatus, QuotaKind, SwipeAction } from '@repo/core';
import type { Boost } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { BalanceService } from '@modules/subscriptions/consumables/balance.service';
import { ENTITLEMENT_SERVICE, type EntitlementService } from '@modules/subscriptions/entitlements';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.constants';
import { BoostRun, BoostStatus } from './dtos/boost.dto';
import { DISCOVERY_ERRORS } from './discovery.constants';
import { DiscoveryError } from './discovery.error';

const BOOST_MS = BOOST_RULES.durationMinutes * 60 * 1000;

/**
 * Boosts (DIS-100..105): the monthly plan allowance, activation, the views
 * counter the deck feeds, and the summary shown once a Boost ends. The deck
 * reads running Boosts straight from `boosts` (DIS-103).
 */
@Injectable()
export class BoostService {
  private readonly logger = new Logger(BoostService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENTITLEMENT_SERVICE) private readonly entitlements: EntitlementService,
    private readonly balances: BalanceService,
  ) {}

  async status(userId: string, now = new Date()): Promise<BoostStatus> {
    const user = await this.member(userId);
    const period = localMonth(user.timeZone, now);
    const [allowance, balance, spent, active, summary] = await Promise.all([
      this.allowance(userId),
      this.balances.balance(userId, ConsumableKind.BOOSTS),
      this.prisma.boost.count({ where: { userId, source: BoostSource.PLAN, period } }),
      this.prisma.boost.findFirst({ where: { userId, startsAt: { lte: now }, endsAt: { gt: now } }, orderBy: { startsAt: 'desc' } }),
      this.prisma.boost.findFirst({ where: { userId, endsAt: { lte: now }, summarySeenAt: null }, orderBy: { endsAt: 'desc' } }),
    ]);
    return {
      remaining: Math.max(0, allowance - spent),
      balance,
      monthlyAllowance: allowance,
      resetsAt: allowance > 0 ? nextMonthStart(user.timeZone, period) : null,
      active: active ? await this.run(active) : null,
      summary: summary ? await this.run(summary) : null,
    };
  }

  /** DIS-101: one Boost at a time, from this month's plan allowance; locked per member. */
  async activate(userId: string): Promise<BoostStatus> {
    const user = await this.member(userId);
    if (user.status === MemberStatus.PAUSED) throw new DiscoveryError(DISCOVERY_ERRORS.profilePaused);
    const allowance = await this.allowance(userId);

    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`boost:${userId}`}))`;
      const now = new Date();
      const period = localMonth(user.timeZone, now);
      const running = await tx.boost.findFirst({ where: { userId, startsAt: { lte: now }, endsAt: { gt: now } }, select: { id: true } });
      if (running) throw new DiscoveryError(DISCOVERY_ERRORS.boostActive);
      const spent = await tx.boost.count({ where: { userId, source: BoostSource.PLAN, period } });
      // SUB-44: the plan's monthly allowance first, then the purchased balance.
      let source = BoostSource.PLAN;
      if (spent >= allowance) {
        if (!(await this.balances.spend(userId, ConsumableKind.BOOSTS, period, tx))) {
          throw new DiscoveryError(DISCOVERY_ERRORS.noBoostsLeft, {
            resetsAt: allowance > 0 ? nextMonthStart(user.timeZone, period).toISOString() : null,
          });
        }
        source = BoostSource.PACK;
      }
      await tx.boost.create({
        data: { userId, source, period, startsAt: now, endsAt: new Date(now.getTime() + BOOST_MS) },
      });
    });
    return this.status(userId);
  }

  /** DIS-105: hide an ended Boost's summary. Unknown, foreign or already dismissed ids are a no-op. */
  async dismissSummary(userId: string, boostId: string): Promise<BoostStatus> {
    await this.prisma.boost.updateMany({
      where: { id: boostId, userId, summarySeenAt: null, endsAt: { lte: new Date() } },
      data: { summarySeenAt: new Date() },
    });
    return this.status(userId);
  }

  /** DIS-104: the deck served these members; count a view on each one's running Boost. */
  async recordViews(userIds: string[]): Promise<void> {
    if (!userIds.length) return;
    try {
      await this.prisma.$executeRaw`
        UPDATE boosts SET views = views + 1
        WHERE user_id = ANY(${userIds}::uuid[]) AND starts_at <= now() AND ends_at > now()`;
    } catch (error) {
      this.logger.warn(`boost views not counted: ${(error as Error).message}`);
    }
  }

  /** ACC-61: the purge removes the member's Boosts. */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      await this.prisma.boost.deleteMany({ where: { userId } });
    } catch (error) {
      this.logger.warn(`boost purge failed for ${userId}: ${(error as Error).message}`);
    }
  }

  private async allowance(userId: string): Promise<number> {
    return (await this.entitlements.quota(userId, QuotaKind.BOOSTS)) ?? 0;
  }

  private async member(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { status: true, timeZone: true } });
    if (!user || user.status === MemberStatus.ONBOARDING) throw new DiscoveryError(DISCOVERY_ERRORS.onboardingRequired);
    return user;
  }

  private async run(boost: Boost): Promise<BoostRun> {
    const likes = await this.prisma.swipe.count({
      where: {
        targetId: boost.userId,
        action: { in: [SwipeAction.LIKE, SwipeAction.SUPER_LIKE] },
        createdAt: { gte: boost.startsAt, lt: boost.endsAt },
      },
    });
    return { id: boost.id, startsAt: boost.startsAt, endsAt: boost.endsAt, views: boost.views, likes };
  }
}

/** A stored zone the runtime does not know falls back to UTC. */
function safeZone(timeZone: string): string {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return timeZone;
  } catch {
    return 'UTC';
  }
}

/** DIS-100: the member's local calendar month, `YYYY-MM`. */
function localMonth(timeZone: string, now: Date): string {
  return dayjs(now).tz(safeZone(timeZone)).format('YYYY-MM');
}

/** 00:00 local on the 1st after `period`. */
function nextMonthStart(timeZone: string, period: string): Date {
  const next = dayjs.utc(`${period}-01`).add(1, 'month').format('YYYY-MM-DD');
  return dayjs.tz(`${next}T00:00:00`, safeZone(timeZone)).toDate();
}
