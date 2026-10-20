import { createHash } from 'crypto';
import { AppealStatus, MemberStatus, ModerationActionType } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { BAN_LIST_CHECKER } from '@modules/auth/services/ban-list.checker';
import {
  buildBanAppeal,
  buildBanEntry,
  buildModerationAction,
  buildUser,
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  type PrismaMock,
} from '@test/index';
import { ModerationAppealOffers, redeemAppealToken } from './appeal-offers.provider';

const tokenKey = (token: string) => `sanction-appeal:${createHash('sha256').update(token).digest('hex')}`;

describe('ModerationAppealOffers', () => {
  let offers: ModerationAppealOffers;
  let prisma: PrismaMock;
  let redis: RedisService;
  const banList = { findEntry: jest.fn() };
  const member = buildUser({ status: MemberStatus.BANNED });
  const ban = buildModerationAction({
    userId: member.id,
    type: ModerationActionType.BAN,
    reason: 'harassment',
  });

  beforeEach(async () => {
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    // ioredis-mock instances share one in-memory store.
    await redis.getClient().flushall();
    const module = await createTestingModule(
      [ModerationAppealOffers],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: BAN_LIST_CHECKER, useValue: banList },
      ],
    );
    offers = module.get(ModerationAppealOffers);
    prisma.user.findUnique.mockResolvedValue(member);
  });

  it('MOD-81: a banned member gets a 30-minute single-use token bound to the member and the action, stored as its SHA-256', async () => {
    prisma.moderationAction.findFirst.mockResolvedValue({ ...ban, appeal: null } as never);

    const offer = await offers.forUser(member.id);

    expect(offer).toMatchObject({ appealStatus: AppealStatus.NONE, reasonCategory: 'harassment' });
    const token = offer.appealToken!;
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    const client = redis.getClient();
    expect(await client.ttl(tokenKey(token))).toBe(30 * 60);
    expect(await client.keys('*')).toEqual([tokenKey(token)]);
    expect(await redeemAppealToken(redis, token)).toEqual({ userId: member.id, actionId: ban.id });
    expect(await redeemAppealToken(redis, token)).toBeNull();
  });

  it('MOD-81: a suspended member is offered the latest suspension', async () => {
    prisma.user.findUnique.mockResolvedValue(buildUser({ id: member.id, status: MemberStatus.SUSPENDED }));
    prisma.moderationAction.findFirst.mockResolvedValue({ ...ban, type: 'SUSPEND', appeal: null } as never);
    await expect(offers.forUser(member.id)).resolves.toMatchObject({ appealStatus: AppealStatus.NONE });
    expect(prisma.moderationAction.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: member.id, type: ModerationActionType.SUSPEND } }),
    );
  });

  it('MOD-81: an existing appeal returns its status and no token', async () => {
    prisma.moderationAction.findFirst.mockResolvedValue({
      ...ban,
      appeal: buildBanAppeal({ status: AppealStatus.UPHELD }),
    } as never);
    await expect(offers.forUser(member.id)).resolves.toEqual({
      appealStatus: AppealStatus.UPHELD,
      reasonCategory: 'harassment',
      appealToken: null,
    });
  });

  it('MOD-80: an `underage` ban, a member not sanctioned and a missing action are UNAVAILABLE', async () => {
    prisma.moderationAction.findFirst.mockResolvedValueOnce({
      ...ban,
      reason: 'underage',
      appeal: null,
    } as never);
    await expect(offers.forUser(member.id)).resolves.toEqual({
      appealStatus: AppealStatus.UNAVAILABLE,
      reasonCategory: 'underage',
      appealToken: null,
    });

    prisma.user.findUnique.mockResolvedValueOnce(buildUser({ status: MemberStatus.ACTIVE }));
    await expect(offers.forUser(member.id)).resolves.toMatchObject({
      appealStatus: AppealStatus.UNAVAILABLE,
      reasonCategory: null,
    });

    prisma.moderationAction.findFirst.mockResolvedValueOnce(null);
    await expect(offers.forUser(member.id)).resolves.toMatchObject({
      appealStatus: AppealStatus.UNAVAILABLE,
    });
  });

  it('MOD-80: a hand-added ban-list entry has nothing to appeal; a member ban-list hit offers its action', async () => {
    banList.findEntry.mockResolvedValueOnce(buildBanEntry({ reason: 'spam', actionId: null }));
    await expect(offers.forBanList({ email: 'a@b.c', subject: null })).resolves.toEqual({
      appealStatus: AppealStatus.UNAVAILABLE,
      reasonCategory: 'spam',
      appealToken: null,
    });

    banList.findEntry.mockResolvedValueOnce(buildBanEntry({ actionId: ban.id }));
    prisma.moderationAction.findUnique.mockResolvedValue({ ...ban, appeal: null } as never);
    await expect(offers.forBanList({ email: 'a@b.c', subject: null })).resolves.toMatchObject({
      appealStatus: AppealStatus.NONE,
    });
  });

  it('MOD-81: Redis down means no token this time', async () => {
    prisma.moderationAction.findFirst.mockResolvedValue({ ...ban, appeal: null } as never);
    jest.spyOn(redis.getClient(), 'set').mockRejectedValue(new Error('redis down'));
    await expect(offers.forUser(member.id)).resolves.toMatchObject({
      appealStatus: AppealStatus.NONE,
      appealToken: null,
    });
  });
});
