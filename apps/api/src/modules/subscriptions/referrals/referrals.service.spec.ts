import { ConfigService } from '@nestjs/config';
import {
  DAY_MS,
  EntitlementSource,
  INVITE_MAX_REWARDS,
  INVITE_REWARD_DAYS,
  MemberStatus,
  ReferralStatus,
  SubscriptionErrorCode,
  SubscriptionTier,
} from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import {
  createConfigFake,
  createPrismaMock,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import { CodeAttemptsService } from '../services/code-attempts.service';
import { EntitlementGrantsService } from '../services/entitlement-grants.service';
import { INVITE_ALPHABET, INVITE_CODE_LENGTH, REFERRAL_LOCK } from '../subscriptions.constants';
import { SubscriptionError } from '../subscriptions.errors';
import { ReferralsService } from './referrals.service';

const INVITER = 'inviter-1';
const INVITEE = 'invitee-1';
const WEB = 'https://heartflint.app';
const p2002 = () => new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });
const daysAgo = (days: number) => new Date(TEST_NOW.getTime() - days * DAY_MS);

const activeMember = (overrides: Record<string, unknown> = {}) => ({
  id: INVITER,
  status: MemberStatus.ACTIVE,
  isActive: true,
  deletedAt: null,
  ...overrides,
});

type Users = Record<string, Record<string, unknown> | null>;

describe('ReferralsService', () => {
  let service: ReferralsService;
  let prisma: PrismaMock;
  let redis: { acquireLock: jest.Mock; releaseLockIfOwner: jest.Mock };
  let attempts: { guard: jest.Mock };
  let grants: { extendOrGrant: jest.Mock };
  let users: Users;
  let sessions: Record<string, string[]>;

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    redis = { acquireLock: jest.fn().mockResolvedValue(true), releaseLockIfOwner: jest.fn() };
    attempts = { guard: jest.fn((_userId: string, attempt: () => Promise<unknown>) => attempt()) };
    grants = { extendOrGrant: jest.fn() };
    users = {
      [INVITER]: activeMember({ createdAt: daysAgo(100) }),
      [INVITEE]: activeMember({ id: INVITEE, createdAt: daysAgo(2), onboardingCompletedAt: daysAgo(8) }),
    };
    sessions = { [INVITER]: ['dev-a'], [INVITEE]: ['dev-b'] };
    prisma.user.findUnique.mockImplementation(
      (async ({ where }: { where: { id: string } }) => users[where.id] ?? null) as never,
    );
    prisma.session.findMany.mockImplementation((async ({ where }: { where: { userId: string } }) =>
      (sessions[where.userId] ?? []).map((deviceId) => ({ deviceId }))) as never);
    prisma.session.findFirst.mockImplementation((async ({
      where,
    }: {
      where: { userId: string; deviceId: { in: string[] } };
    }) =>
      (sessions[where.userId] ?? []).some((d) => where.deviceId.in.includes(d))
        ? { id: 's' }
        : null) as never);
    prisma.inviteCode.findUnique.mockImplementation((async ({
      where,
    }: {
      where: { code?: string; userId?: string };
    }) =>
      where.code === 'ABCD2345'
        ? { userId: INVITER, code: 'ABCD2345' }
        : where.userId === INVITEE
          ? { userId: INVITEE, code: 'MINE2345' }
          : null) as never);
    prisma.referral.findUnique.mockResolvedValue(null);
    prisma.referral.count.mockResolvedValue(0);
    prisma.referral.updateMany.mockResolvedValue({ count: 1 });
    const module = await createTestingModule(
      [ReferralsService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: ConfigService, useValue: createConfigFake({ publicWebUrl: WEB }) },
        { token: CodeAttemptsService, useValue: attempts },
        { token: EntitlementGrantsService, useValue: grants },
      ],
    );
    service = module.get(ReferralsService);
  });

  afterEach(useRealClock);

  describe('myInvite', () => {
    it('SUB-31: answers the existing code, its link and the counts', async () => {
      prisma.referral.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
      await expect(service.myInvite(INVITEE)).resolves.toEqual({
        code: 'MINE2345',
        link: `${WEB}/invite/MINE2345`,
        rewardDays: INVITE_REWARD_DAYS,
        maxRewards: INVITE_MAX_REWARDS,
        rewardedCount: 2,
        pendingCount: 1,
        canApplyCode: true,
        invited: false,
      });
      expect(prisma.inviteCode.create).not.toHaveBeenCalled();
    });

    it('SUB-31: creates an 8-character code without look-alikes on first request', async () => {
      prisma.inviteCode.create.mockImplementation(
        (async ({ data }: { data: { code: string } }) => data) as never,
      );
      const invite = await service.myInvite(INVITER);
      expect(invite.code).toHaveLength(INVITE_CODE_LENGTH);
      expect([...invite.code].every((c) => INVITE_ALPHABET.includes(c))).toBe(true);
      expect(invite.code).not.toMatch(/[01IOL]/);
      expect(prisma.inviteCode.create).toHaveBeenCalledWith({ data: { userId: INVITER, code: invite.code } });
    });

    it('SUB-31: retries a code that collided with another member', async () => {
      prisma.inviteCode.create
        .mockRejectedValueOnce(p2002())
        .mockImplementationOnce((async ({ data }: { data: { code: string } }) => data) as never);
      const invite = await service.myInvite(INVITER);
      expect(prisma.inviteCode.create).toHaveBeenCalledTimes(2);
      expect(invite.code).toBe(prisma.inviteCode.create.mock.calls[1]![0].data.code);
    });

    it('SUB-31: answers the code a concurrent request made for the member', async () => {
      prisma.inviteCode.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ userId: INVITER, code: 'RACE2345' } as never);
      prisma.inviteCode.create.mockRejectedValue(p2002());
      await expect(service.myInvite(INVITER)).resolves.toMatchObject({ code: 'RACE2345' });
    });

    it('SUB-31: gives up after 5 collisions', async () => {
      prisma.inviteCode.create.mockRejectedValue(p2002());
      await expect(service.myInvite(INVITER)).rejects.toThrow('could not allocate an invite code');
      expect(prisma.inviteCode.create).toHaveBeenCalledTimes(5);
    });

    it('SUB-31: any other create failure propagates', async () => {
      prisma.inviteCode.create.mockRejectedValue(new Error('db down'));
      await expect(service.myInvite(INVITER)).rejects.toThrow('db down');
    });

    it('SUB-32: a member who was invited, or is older than the window, cannot apply a code', async () => {
      prisma.referral.findUnique.mockResolvedValueOnce({ id: 'r' } as never);
      prisma.inviteCode.create.mockImplementation(
        (async ({ data }: { data: { code: string } }) => data) as never,
      );
      await expect(service.myInvite(INVITEE)).resolves.toMatchObject({ canApplyCode: false, invited: true });
      await expect(service.myInvite(INVITER)).resolves.toMatchObject({ canApplyCode: false, invited: false });
    });
  });

  describe('applyCode', () => {
    it('SUB-32: records a PENDING referral and answers the invite', async () => {
      const invite = await service.applyCode(INVITEE, ' abcd2345 ');
      expect(attempts.guard).toHaveBeenCalledWith(INVITEE, expect.any(Function));
      expect(prisma.inviteCode.findUnique).toHaveBeenCalledWith({ where: { code: 'ABCD2345' } });
      expect(prisma.referral.create).toHaveBeenCalledWith({
        data: { inviterId: INVITER, inviteeId: INVITEE, status: ReferralStatus.PENDING },
      });
      expect(invite.code).toBe('MINE2345');
    });

    it('SUB-32: an unknown code is INVITE_CODE_INVALID', async () => {
      await expect(service.applyCode(INVITEE, 'NOPE2345')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVITE_CODE_INVALID,
      });
    });

    it.each([
      ['gone', null],
      ['deactivated', activeMember({ isActive: false })],
      ['deleted', activeMember({ deletedAt: daysAgo(1) })],
      ['suspended', activeMember({ status: MemberStatus.SUSPENDED })],
      ['banned', activeMember({ status: MemberStatus.BANNED })],
      ['hidden', activeMember({ status: MemberStatus.HIDDEN })],
    ])('SUB-35: a code whose inviter is %s is INVITE_CODE_INVALID', async (_label, inviter) => {
      users[INVITER] = inviter;
      await expect(service.applyCode(INVITEE, 'ABCD2345')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVITE_CODE_INVALID,
      });
      expect(prisma.referral.create).not.toHaveBeenCalled();
    });

    it('SUB-35: your own code is INVITE_SELF', async () => {
      await expect(service.applyCode(INVITER, 'ABCD2345')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVITE_SELF,
      });
    });

    it('SUB-32: a second code is INVITE_ALREADY_APPLIED', async () => {
      prisma.referral.findUnique.mockResolvedValue({ id: 'r' } as never);
      await expect(service.applyCode(INVITEE, 'ABCD2345')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVITE_ALREADY_APPLIED,
      });
    });

    it('SUB-32: a concurrent apply that won the insert (P2002) is INVITE_ALREADY_APPLIED', async () => {
      prisma.referral.create.mockRejectedValue(p2002());
      await expect(service.applyCode(INVITEE, 'ABCD2345')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVITE_ALREADY_APPLIED,
      });
    });

    it('SUB-32: any other insert failure propagates', async () => {
      prisma.referral.create.mockRejectedValue(new Error('db down'));
      await expect(service.applyCode(INVITEE, 'ABCD2345')).rejects.toThrow('db down');
    });

    it('SUB-32: an account older than 7 days is INVITE_WINDOW_CLOSED', async () => {
      users[INVITEE] = { ...users[INVITEE], createdAt: new Date(TEST_NOW.getTime() - 7 * DAY_MS - 1) };
      await expect(service.applyCode(INVITEE, 'ABCD2345')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVITE_WINDOW_CLOSED,
      });
    });

    it('SUB-32: an account exactly 7 days old can still apply', async () => {
      users[INVITEE] = { ...users[INVITEE], createdAt: daysAgo(7) };
      await expect(service.applyCode(INVITEE, 'ABCD2345')).resolves.toBeDefined();
    });

    it('SUB-35: members who shared a device are INVITE_DEVICE_MATCH', async () => {
      sessions[INVITEE] = ['dev-x', 'dev-a'];
      await expect(service.applyCode(INVITEE, 'ABCD2345')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVITE_DEVICE_MATCH,
      });
      expect(prisma.referral.create).not.toHaveBeenCalled();
    });

    it('SUB-35: an inviter without sessions shares no device', async () => {
      sessions[INVITER] = [];
      await expect(service.applyCode(INVITEE, 'ABCD2345')).resolves.toBeDefined();
      expect(prisma.session.findFirst).not.toHaveBeenCalled();
    });

    it('SUB-29: TOO_MANY_ATTEMPTS from the guard stops the attempt', async () => {
      attempts.guard.mockRejectedValue(
        new SubscriptionError(SubscriptionErrorCode.TOO_MANY_ATTEMPTS, { retryAfterSeconds: 60 }),
      );
      await expect(service.applyCode(INVITEE, 'ABCD2345')).rejects.toMatchObject({
        code: SubscriptionErrorCode.TOO_MANY_ATTEMPTS,
      });
      expect(prisma.inviteCode.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('settleDue', () => {
    const referral = (overrides: Record<string, unknown> = {}) => ({
      id: 'ref-1',
      inviterId: INVITER,
      inviteeId: INVITEE,
      status: ReferralStatus.PENDING,
      createdAt: daysAgo(10),
      ...overrides,
    });
    const closedAs = (status: ReferralStatus, rejectReason: string | null) =>
      expect(prisma.referral.update).toHaveBeenCalledWith({
        where: { id: 'ref-1' },
        data: { status, rejectReason, settledAt: TEST_NOW },
      });

    beforeEach(() => prisma.referral.findMany.mockResolvedValue([referral()] as never));

    it('SUB-33: runs under the referral lock and releases it', async () => {
      await service.settleDue();
      expect(redis.acquireLock).toHaveBeenCalledWith(REFERRAL_LOCK.key, REFERRAL_LOCK.ttlS, `${process.pid}`);
      expect(prisma.referral.findMany).toHaveBeenCalledWith({
        where: { status: ReferralStatus.PENDING },
        orderBy: { createdAt: 'asc' },
        take: 500,
      });
      expect(redis.releaseLockIfOwner).toHaveBeenCalledWith(REFERRAL_LOCK.key, `${process.pid}`);
    });

    it('SUB-33: does nothing while another instance holds the lock', async () => {
      redis.acquireLock.mockResolvedValue(false);
      await expect(service.settleDue()).resolves.toBe(0);
      expect(prisma.referral.findMany).not.toHaveBeenCalled();
    });

    it('SUB-33: releases the lock when the read fails', async () => {
      prisma.referral.findMany.mockRejectedValue(new Error('db down'));
      await expect(service.settleDue()).rejects.toThrow('db down');
      expect(redis.releaseLockIfOwner).toHaveBeenCalled();
    });

    it('SUB-34: rewards the inviter with 7 days of Plus as a REFERRAL entitlement, claimed first', async () => {
      await expect(service.settleDue()).resolves.toBe(1);
      expect(prisma.referral.updateMany).toHaveBeenCalledWith({
        where: { id: 'ref-1', status: ReferralStatus.PENDING },
        data: { status: ReferralStatus.REWARDED, settledAt: TEST_NOW },
      });
      expect(grants.extendOrGrant).toHaveBeenCalledWith(
        INVITER,
        SubscriptionTier.PLUS,
        INVITE_REWARD_DAYS,
        EntitlementSource.REFERRAL,
      );
      expect(prisma.referral.updateMany.mock.invocationCallOrder[0]!).toBeLessThan(
        grants.extendOrGrant.mock.invocationCallOrder[0]!,
      );
    });

    it('SUB-33: a referral another run already claimed is not rewarded twice', async () => {
      prisma.referral.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.settleDue()).resolves.toBe(0);
      expect(grants.extendOrGrant).not.toHaveBeenCalled();
    });

    it('SUB-34: a failed grant puts the referral back to PENDING and the run goes on', async () => {
      prisma.referral.findMany.mockResolvedValue([referral(), referral({ id: 'ref-2' })] as never);
      grants.extendOrGrant.mockRejectedValueOnce(new Error('db down'));
      await expect(service.settleDue()).resolves.toBe(1);
      expect(prisma.referral.update).toHaveBeenCalledWith({
        where: { id: 'ref-1' },
        data: { status: ReferralStatus.PENDING, settledAt: null },
      });
    });

    it('SUB-33: waits while the invitee has not finished onboarding', async () => {
      users[INVITEE] = { ...users[INVITEE], onboardingCompletedAt: null };
      await expect(service.settleDue()).resolves.toBe(0);
      expect(prisma.referral.update).not.toHaveBeenCalled();
      expect(prisma.referral.updateMany).not.toHaveBeenCalled();
    });

    it('SUB-33: drops a referral whose invitee never onboarded within 60 days (NOT_ONBOARDED)', async () => {
      users[INVITEE] = { ...users[INVITEE], onboardingCompletedAt: null };
      prisma.referral.findMany.mockResolvedValue([
        referral({ createdAt: new Date(TEST_NOW.getTime() - 60 * DAY_MS - 1) }),
      ] as never);
      await expect(service.settleDue()).resolves.toBe(1);
      closedAs(ReferralStatus.REJECTED, 'NOT_ONBOARDED');
    });

    it('SUB-33: waits until 7 days after onboarding', async () => {
      users[INVITEE] = {
        ...users[INVITEE],
        onboardingCompletedAt: new Date(TEST_NOW.getTime() - 7 * DAY_MS + 1),
      };
      await expect(service.settleDue()).resolves.toBe(0);
      expect(grants.extendOrGrant).not.toHaveBeenCalled();
    });

    it.each([
      ['gone', null],
      ['deactivated', { isActive: false }],
      ['deleted', { deletedAt: daysAgo(1) }],
      ['banned', { status: MemberStatus.BANNED }],
      ['suspended', { status: MemberStatus.SUSPENDED }],
      ['hidden', { status: MemberStatus.HIDDEN }],
    ])('SUB-33: rejects when the invitee is %s (INVITEE_INACTIVE)', async (_label, change) => {
      users[INVITEE] = change === null ? null : { ...users[INVITEE], ...change };
      await expect(service.settleDue()).resolves.toBe(1);
      closedAs(ReferralStatus.REJECTED, 'INVITEE_INACTIVE');
      expect(grants.extendOrGrant).not.toHaveBeenCalled();
    });

    it.each([
      ['gone', null],
      ['deactivated', { isActive: false }],
      ['deleted', { deletedAt: daysAgo(1) }],
      ['banned', { status: MemberStatus.BANNED }],
    ])('SUB-35: rejects when the inviter is %s (INVITER_INACTIVE)', async (_label, change) => {
      users[INVITER] = change === null ? null : { ...users[INVITER], ...change };
      await expect(service.settleDue()).resolves.toBe(1);
      closedAs(ReferralStatus.REJECTED, 'INVITER_INACTIVE');
    });

    it('SUB-35: rejects members who shared a device since the code was applied (DEVICE_MATCH)', async () => {
      sessions[INVITEE] = ['dev-a'];
      await expect(service.settleDue()).resolves.toBe(1);
      closedAs(ReferralStatus.REJECTED, 'DEVICE_MATCH');
    });

    it('SUB-34: caps the inviter at 5 rewarded invites (CAPPED)', async () => {
      prisma.referral.count.mockResolvedValue(INVITE_MAX_REWARDS);
      await expect(service.settleDue()).resolves.toBe(1);
      expect(prisma.referral.count).toHaveBeenCalledWith({
        where: { inviterId: INVITER, status: ReferralStatus.REWARDED },
      });
      closedAs(ReferralStatus.CAPPED, null);
      expect(grants.extendOrGrant).not.toHaveBeenCalled();
    });
  });

  describe('onUserPurged', () => {
    it("ACC-61: removes the member's code, referrals and promo redemptions", async () => {
      await service.onUserPurged({ userId: INVITER } as never);
      expect(prisma.inviteCode.deleteMany).toHaveBeenCalledWith({ where: { userId: INVITER } });
      expect(prisma.referral.deleteMany).toHaveBeenCalledWith({
        where: { OR: [{ inviterId: INVITER }, { inviteeId: INVITER }] },
      });
      expect(prisma.promoRedemption.deleteMany).toHaveBeenCalledWith({ where: { userId: INVITER } });
    });

    it('ACC-61: a failed purge is logged, not thrown', async () => {
      prisma.$transaction.mockRejectedValueOnce(new Error('db down'));
      await expect(service.onUserPurged({ userId: INVITER } as never)).resolves.toBeUndefined();
    });
  });
});
