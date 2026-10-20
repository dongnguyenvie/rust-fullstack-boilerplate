import { createHash, randomBytes } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { MemberStatus, AppealStatus, ModerationActionType } from '@repo/core';
import type { BanAppeal, ModerationAction } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { BAN_LIST_CHECKER, type BanListQuery } from '@modules/auth/services/ban-list.checker';
import type { AppealOffer, SanctionAppeals } from '@modules/auth/providers/sanction-appeals.provider';
import { MODERATION_RULES, UNAPPEALABLE_REASON } from '../moderation.constants';
import type { ModerationBanListChecker } from '../services/ban-list.checker';

/** What an appeal token stands for. */
export interface AppealTokenClaim {
  userId: string;
  actionId: string;
}

const tokenKey = (token: string) => `sanction-appeal:${createHash('sha256').update(token).digest('hex')}`;

/** Returns the member and action and burns the token, or null when it is unknown, expired or used (MOD-81). */
export async function redeemAppealToken(
  redis: RedisService,
  token: string,
): Promise<AppealTokenClaim | null> {
  const raw = await redis.getClient().getdel(tokenKey(token));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AppealTokenClaim;
  } catch {
    return null;
  }
}

type ActionWithAppeal = ModerationAction & { appeal: BanAppeal | null };

const unavailable = (reasonCategory: string | null): AppealOffer => ({
  appealStatus: AppealStatus.UNAVAILABLE,
  reasonCategory,
  appealToken: null,
});

/**
 * MOD-80, MOD-81: the appeal fields of a banned / suspended sign-in refusal.
 * Auth binds `SANCTION_APPEALS` to this class with `useClass`; it needs only
 * global providers and the ban-list checker auth already holds.
 */
@Injectable()
export class ModerationAppealOffers implements SanctionAppeals {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @Inject(BAN_LIST_CHECKER) private readonly banList: ModerationBanListChecker,
  ) {}

  async forUser(userId: string): Promise<AppealOffer> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
    const type =
      user?.status === MemberStatus.BANNED
        ? ModerationActionType.BAN
        : user?.status === MemberStatus.SUSPENDED
          ? ModerationActionType.SUSPEND
          : null;
    if (!type) return unavailable(null);
    const action = await this.prisma.moderationAction.findFirst({
      where: { userId, type },
      orderBy: { createdAt: 'desc' },
      include: { appeal: true },
    });
    return this.offerFor(action);
  }

  async forBanList(query: BanListQuery): Promise<AppealOffer> {
    const entry = await this.banList.findEntry(query);
    // MOD-80: a hand-added entry has no member action to appeal.
    if (!entry?.actionId) return unavailable(entry?.reason ?? null);
    const action = await this.prisma.moderationAction.findUnique({
      where: { id: entry.actionId },
      include: { appeal: true },
    });
    return this.offerFor(action);
  }

  private async offerFor(action: ActionWithAppeal | null): Promise<AppealOffer> {
    if (!action) return unavailable(null);
    if (action.appeal)
      return { appealStatus: action.appeal.status, reasonCategory: action.reason, appealToken: null };
    if (action.type === ModerationActionType.BAN && action.reason === UNAPPEALABLE_REASON)
      return unavailable(action.reason);
    const appealToken = await this.issue({ userId: action.userId, actionId: action.id });
    return { appealStatus: AppealStatus.NONE, reasonCategory: action.reason, appealToken };
  }

  private async issue(claim: AppealTokenClaim): Promise<string | null> {
    const token = randomBytes(32).toString('base64url');
    try {
      await this.redis
        .getClient()
        .set(tokenKey(token), JSON.stringify(claim), 'EX', MODERATION_RULES.appealTokenTtlS);
      return token;
    } catch {
      // Redis down: no form this time; signing in again retries.
      return null;
    }
  }
}
