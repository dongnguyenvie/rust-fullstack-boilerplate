import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Prisma, UserFlag } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users';
import { SAFETY_RULES, UserFlagResolution } from '../safety.constants';
import {
  SAFETY_EVENTS,
  type CapReachedEvent,
  type FlaggedEvent,
  type SwipeCheckpointEvent,
} from '../safety.events';
import { DAY_MS, ModerationPriority, UserFlagType } from '@repo/core';

/**
 * Automatic flags for the moderation queue (moderation.md Flags): the SAF-26
 * like-everyone check (every 50th swipe and nightly), `RATE_LIMITED` when a
 * daily hard cap or the CHA-32 spam check trips, `OFFENSIVE_MESSAGES` for
 * repeated chat "Send anyway" (CHA-66), and `AUTO_HIDDEN` for the safety
 * service. One unresolved flag per (user, type).
 */
@Injectable()
export class SafetyFlagsService {
  private readonly logger = new Logger(SafetyFlagsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  /** Creates the flag unless one of that type is still open; returns the open one either way. */
  async raise(
    userId: string,
    type: UserFlagType,
    priority: ModerationPriority = ModerationPriority.NORMAL,
    details?: Prisma.InputJsonValue,
  ): Promise<UserFlag> {
    const open = await this.prisma.userFlag.findFirst({ where: { userId, type, resolvedAt: null } });
    if (open) {
      if (priority === ModerationPriority.URGENT && open.priority !== ModerationPriority.URGENT) {
        return this.prisma.userFlag.update({ where: { id: open.id }, data: { priority } });
      }
      return open;
    }
    const flag = await this.prisma.userFlag.create({ data: { userId, type, priority, details } });
    const event: FlaggedEvent = { flagId: flag.id, userId, type };
    this.events.emit(SAFETY_EVENTS.flagged, event);
    return flag;
  }

  /** For moderation (SAF-22, SAF-28): closes the open flag of that type. */
  async resolve(userId: string, type: UserFlagType, resolution: UserFlagResolution): Promise<boolean> {
    const result = await this.prisma.userFlag.updateMany({
      where: { userId, type, resolvedAt: null },
      data: { resolvedAt: new Date(), resolution },
    });
    return result.count > 0;
  }

  /**
   * SAF-26: over the member's most recent 500 swipes, at least 200 swipes and a
   * like ratio strictly above 95 %. Skipped while a flag is open or for 30 days
   * after a moderator's `clear` (SAF-28). Returns true when it flagged.
   */
  async checkLikeRatio(userId: string, now = new Date()): Promise<boolean> {
    const [stats] = await this.prisma.$queryRaw<{ total: bigint; likes: bigint }[]>`
      SELECT count(*) AS total, count(*) FILTER (WHERE action IN ('LIKE', 'SUPER_LIKE')) AS likes
      FROM (
        SELECT action FROM swipes WHERE swiper_id = ${userId}::uuid
        ORDER BY created_at DESC LIMIT ${SAFETY_RULES.likeRatioWindowSwipes}
      ) recent`;
    const total = Number(stats?.total ?? 0);
    const likes = Number(stats?.likes ?? 0);
    if (total < SAFETY_RULES.likeRatioMinSwipes || likes / total <= SAFETY_RULES.likeRatioThreshold)
      return false;

    const recent = await this.prisma.userFlag.findFirst({
      where: {
        userId,
        type: UserFlagType.LIKE_EVERYONE,
        OR: [
          { resolvedAt: null },
          {
            resolution: UserFlagResolution.CLEAR,
            resolvedAt: { gt: new Date(now.getTime() - SAFETY_RULES.likeRatioClearDays * DAY_MS) },
          },
        ],
      },
      select: { id: true },
    });
    if (recent) return false;
    await this.raise(userId, UserFlagType.LIKE_EVERYONE, ModerationPriority.NORMAL, {
      total,
      likes,
      ratio: likes / total,
    });
    return true;
  }

  /** SAF-26 nightly pass over everyone who swiped in the last 24 h. */
  async nightlyLikeRatio(): Promise<void> {
    try {
      const rows = await this.prisma.$queryRaw<{ swiper_id: string }[]>`
        SELECT DISTINCT swiper_id FROM swipes WHERE created_at > now() - interval '24 hours'`;
      let flagged = 0;
      for (const { swiper_id } of rows) if (await this.checkLikeRatio(swiper_id)) flagged += 1;
      if (flagged) this.logger.log(`Flagged ${flagged} members for like-everyone.`);
    } catch (error) {
      this.logger.warn(`Nightly like-ratio check failed: ${(error as Error).message}`);
    }
  }

  @OnEvent(SAFETY_EVENTS.swipeCheckpoint)
  async onSwipeCheckpoint({ userId }: SwipeCheckpointEvent): Promise<void> {
    await this.safely(() => this.checkLikeRatio(userId));
  }

  @OnEvent(SAFETY_EVENTS.capReached)
  async onCapReached({ userId, cap }: CapReachedEvent): Promise<void> {
    await this.safely(() =>
      this.raise(userId, UserFlagType.RATE_LIMITED, ModerationPriority.NORMAL, { cap }),
    );
  }

  /** CHA-32: chats calls it on `chats.spamSuspected` (ENG-473). */
  async onSpamSuspected({
    userId,
    conversationId,
  }: {
    userId: string;
    conversationId: string;
  }): Promise<void> {
    await this.safely(() =>
      this.raise(userId, UserFlagType.RATE_LIMITED, ModerationPriority.NORMAL, {
        cap: 'messages.spam',
        conversationId,
      }),
    );
  }

  /**
   * CHA-65, CHA-66: count the "Send anyway" (ids only) and flag at 5 within 7 days. Chats calls it
   * on `chats.sentAnyway` (ENG-473).
   */
  async onSentAnyway({
    userId,
    conversationId,
    messageId,
  }: {
    userId: string;
    conversationId: string;
    messageId: string;
  }): Promise<void> {
    await this.safely(async () => {
      await this.prisma.offensiveSendConfirmation.create({ data: { userId, conversationId, messageId } });
      const windowDays = SAFETY_RULES.sentAnywayWindowDays;
      const count = await this.prisma.offensiveSendConfirmation.count({
        where: { userId, createdAt: { gt: new Date(Date.now() - windowDays * DAY_MS) } },
      });
      if (count >= SAFETY_RULES.sentAnywayFlagCount) {
        await this.raise(userId, UserFlagType.OFFENSIVE_MESSAGES, ModerationPriority.NORMAL, {
          count,
          windowDays,
        });
      }
    });
  }

  /** CHA-65: "Send anyway" rows are kept 90 days. */
  async purgeOldSentAnyway(): Promise<void> {
    const before = new Date(Date.now() - SAFETY_RULES.sentAnywayRetentionDays * DAY_MS);
    await this.safely(() =>
      this.prisma.offensiveSendConfirmation.deleteMany({ where: { createdAt: { lt: before } } }),
    );
  }

  /** CHA-65: the account purge takes the member's "Send anyway" rows. */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    await this.safely(() => this.prisma.offensiveSendConfirmation.deleteMany({ where: { userId } }));
  }

  private async safely(run: () => Promise<unknown>): Promise<void> {
    try {
      await run();
    } catch (error) {
      this.logger.error(`Safety flag handling failed: ${(error as Error).message}`);
    }
  }
}
