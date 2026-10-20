import { randomInt } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import {
  EntitlementSource,
  INVITE_APPLY_WINDOW_DAYS,
  INVITE_MAX_REWARDS,
  INVITE_QUALIFY_DAYS,
  INVITE_REWARD_DAYS,
  MemberStatus,
  ReferralStatus,
  SubscriptionTier,
  SubscriptionErrorCode,
  DAY_MS,
} from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import { CodeAttemptsService } from '../services/code-attempts.service';
import { EntitlementGrantsService } from '../services/entitlement-grants.service';
import { INVITE_ALPHABET, INVITE_CODE_LENGTH, REFERRAL_LOCK } from '../subscriptions.constants';
import { SubscriptionError } from '../subscriptions.errors';
import { MyInvite } from '../dtos/referral.dto';

/** A referral whose invitee never finishes onboarding is dropped after this long. */
const STALE_AFTER_DAYS = 60;
const BAD_STATUSES = new Set<string>([
  MemberStatus.SUSPENDED,
  MemberStatus.BANNED,
  MemberStatus.DELETED,
  MemberStatus.HIDDEN,
]);

/** SUB-31..35: invite codes, applying them and the reward once the invitee has stayed active. */
@Injectable()
export class ReferralsService {
  private readonly logger = new Logger(ReferralsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
    private readonly attempts: CodeAttemptsService,
    private readonly grants: EntitlementGrantsService,
  ) {}

  async myInvite(userId: string): Promise<MyInvite> {
    const code = await this.codeOf(userId);
    const [rewardedCount, pendingCount, referral, user] = await Promise.all([
      this.prisma.referral.count({ where: { inviterId: userId, status: ReferralStatus.REWARDED } }),
      this.prisma.referral.count({ where: { inviterId: userId, status: ReferralStatus.PENDING } }),
      this.prisma.referral.findUnique({ where: { inviteeId: userId } }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } }),
    ]);
    const origin = this.config.getOrThrow<string>('publicWebUrl');
    return {
      code,
      link: `${origin}/invite/${code}`,
      rewardDays: INVITE_REWARD_DAYS,
      maxRewards: INVITE_MAX_REWARDS,
      rewardedCount,
      pendingCount,
      canApplyCode: !referral && !!user && this.inWindow(user.createdAt),
      invited: !!referral,
    };
  }

  /** SUB-32, SUB-35. */
  applyCode(userId: string, rawCode: string): Promise<MyInvite> {
    return this.attempts
      .guard(userId, () => this.applyOnce(userId, rawCode.trim().toUpperCase()))
      .then(() => this.myInvite(userId));
  }

  private async applyOnce(userId: string, code: string): Promise<void> {
    const invite = await this.prisma.inviteCode.findUnique({ where: { code } });
    const inviter = invite
      ? await this.prisma.user.findUnique({
          where: { id: invite.userId },
          select: { id: true, status: true, isActive: true, deletedAt: true },
        })
      : null;
    if (!invite || !inviter || !inviter.isActive || inviter.deletedAt || BAD_STATUSES.has(inviter.status)) {
      throw new SubscriptionError(SubscriptionErrorCode.INVITE_CODE_INVALID);
    }
    if (inviter.id === userId) throw new SubscriptionError(SubscriptionErrorCode.INVITE_SELF);
    if (await this.prisma.referral.findUnique({ where: { inviteeId: userId } })) {
      throw new SubscriptionError(SubscriptionErrorCode.INVITE_ALREADY_APPLIED);
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { createdAt: true } });
    if (!user || !this.inWindow(user.createdAt))
      throw new SubscriptionError(SubscriptionErrorCode.INVITE_WINDOW_CLOSED);
    if (await this.sharesDevice(inviter.id, userId))
      throw new SubscriptionError(SubscriptionErrorCode.INVITE_DEVICE_MATCH);
    try {
      await this.prisma.referral.create({
        data: { inviterId: inviter.id, inviteeId: userId, status: ReferralStatus.PENDING },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new SubscriptionError(SubscriptionErrorCode.INVITE_ALREADY_APPLIED);
      }
      throw error;
    }
  }

  /** SUB-33: settle pending referrals whose invitee has been active long enough. Returns how many were settled. */
  async settleDue(): Promise<number> {
    const token = `${process.pid}`;
    if (!(await this.redis.acquireLock(REFERRAL_LOCK.key, REFERRAL_LOCK.ttlS, token))) return 0;
    try {
      const pending = await this.prisma.referral.findMany({
        where: { status: ReferralStatus.PENDING },
        orderBy: { createdAt: 'asc' },
        take: 500,
      });
      let settled = 0;
      for (const referral of pending) {
        try {
          if (await this.settle(referral)) settled += 1;
        } catch (error) {
          this.logger.warn(`referral ${referral.id} failed: ${(error as Error)?.message}`);
        }
      }
      return settled;
    } finally {
      await this.redis.releaseLockIfOwner(REFERRAL_LOCK.key, token);
    }
  }

  /** ACC-61: the purge removes the member's code and every referral they are part of. */
  @OnEvent(USER_EVENTS.purged)
  async onUserPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      await this.prisma.$transaction([
        this.prisma.inviteCode.deleteMany({ where: { userId } }),
        this.prisma.referral.deleteMany({ where: { OR: [{ inviterId: userId }, { inviteeId: userId }] } }),
        this.prisma.promoRedemption.deleteMany({ where: { userId } }),
      ]);
    } catch (error) {
      this.logger.warn(`purge of referrals failed for ${userId}: ${(error as Error)?.message}`);
    }
  }

  private async settle(referral: {
    id: string;
    inviterId: string;
    inviteeId: string;
    createdAt: Date;
  }): Promise<boolean> {
    const now = Date.now();
    const [invitee, inviter] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: referral.inviteeId },
        select: { status: true, isActive: true, deletedAt: true, onboardingCompletedAt: true },
      }),
      this.prisma.user.findUnique({
        where: { id: referral.inviterId },
        select: { status: true, isActive: true, deletedAt: true },
      }),
    ]);
    if (!invitee || invitee.deletedAt || !invitee.isActive || BAD_STATUSES.has(invitee.status)) {
      return this.close(referral.id, ReferralStatus.REJECTED, 'INVITEE_INACTIVE');
    }
    if (!invitee.onboardingCompletedAt) {
      if (now - referral.createdAt.getTime() > STALE_AFTER_DAYS * DAY_MS) {
        return this.close(referral.id, ReferralStatus.REJECTED, 'NOT_ONBOARDED');
      }
      return false;
    }
    if (now - invitee.onboardingCompletedAt.getTime() < INVITE_QUALIFY_DAYS * DAY_MS) return false;
    if (!inviter || inviter.deletedAt || !inviter.isActive || BAD_STATUSES.has(inviter.status)) {
      return this.close(referral.id, ReferralStatus.REJECTED, 'INVITER_INACTIVE');
    }
    if (await this.sharesDevice(referral.inviterId, referral.inviteeId)) {
      return this.close(referral.id, ReferralStatus.REJECTED, 'DEVICE_MATCH');
    }
    const rewarded = await this.prisma.referral.count({
      where: { inviterId: referral.inviterId, status: ReferralStatus.REWARDED },
    });
    if (rewarded >= INVITE_MAX_REWARDS) return this.close(referral.id, ReferralStatus.CAPPED, null);

    // Claim first so a repeated run cannot reward twice, then grant.
    const claimed = await this.prisma.referral.updateMany({
      where: { id: referral.id, status: ReferralStatus.PENDING },
      data: { status: ReferralStatus.REWARDED, settledAt: new Date() },
    });
    if (!claimed.count) return false;
    try {
      await this.grants.extendOrGrant(
        referral.inviterId,
        SubscriptionTier.PLUS,
        INVITE_REWARD_DAYS,
        EntitlementSource.REFERRAL,
      );
    } catch (error) {
      await this.prisma.referral.update({
        where: { id: referral.id },
        data: { status: ReferralStatus.PENDING, settledAt: null },
      });
      throw error;
    }
    return true;
  }

  private async close(id: string, status: ReferralStatus, reason: string | null): Promise<boolean> {
    await this.prisma.referral.update({
      where: { id },
      data: { status, rejectReason: reason, settledAt: new Date() },
    });
    return true;
  }

  private inWindow(createdAt: Date): boolean {
    return Date.now() - createdAt.getTime() <= INVITE_APPLY_WINDOW_DAYS * DAY_MS;
  }

  /** SUB-35: two members who ever signed in on the same device id are the same person for this purpose. */
  private async sharesDevice(a: string, b: string): Promise<boolean> {
    const mine = await this.prisma.session.findMany({ where: { userId: a }, select: { deviceId: true } });
    if (!mine.length) return false;
    const hit = await this.prisma.session.findFirst({
      where: { userId: b, deviceId: { in: mine.map((s) => s.deviceId) } },
      select: { id: true },
    });
    return !!hit;
  }

  private async codeOf(userId: string): Promise<string> {
    const existing = await this.prisma.inviteCode.findUnique({ where: { userId } });
    if (existing) return existing.code;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = Array.from(
        { length: INVITE_CODE_LENGTH },
        () => INVITE_ALPHABET[randomInt(INVITE_ALPHABET.length)],
      ).join('');
      try {
        return (await this.prisma.inviteCode.create({ data: { userId, code } })).code;
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
        // Either another request made this member's code or the random code collided.
        const raced = await this.prisma.inviteCode.findUnique({ where: { userId } });
        if (raced) return raced.code;
      }
    }
    throw new Error('could not allocate an invite code');
  }
}
