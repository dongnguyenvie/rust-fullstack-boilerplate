import { Logger } from '@nestjs/common';
import { AuthErrorCode, AuthProvider, DAY_MS, MemberStatus, UserErrorCode } from '@repo/core';
import {
  buildUser,
  createEventsSpy,
  createPrismaMock,
  createQueueFake,
  createRedisServiceFake,
  useFixedClock,
  useRealClock,
  type PrismaMock,
  type QueueFake,
} from '@test/index';
import type { RedisService } from '@core/redis/redis.service';
import { jobId, QUEUES } from '@jobs/contracts';
import { UsersProducer } from '@jobs/producers';
import { DELETION_GRACE_DAYS } from '@core/auth/account-status';
import { USER_EVENTS } from '../users.events';
import { AccountDeletionService } from './account-deletion.service';
import { issueRestoreToken } from '@modules/auth';

const purgeJobId = (userId: string, at: Date) => jobId(QUEUES.users.jobs.purgeAccount, userId, at.getTime());

/** Minimal BullMQ job handle for `getJob`. */
const jobHandle = (state: { active?: boolean; failed?: boolean } = {}) => ({
  isActive: jest.fn(async () => !!state.active),
  getState: jest.fn(async () => (state.active ? 'active' : state.failed ? 'failed' : 'waiting')),
  remove: jest.fn(async () => undefined),
});

describe('AccountDeletionService', () => {
  let prisma: PrismaMock;
  let redis: RedisService;
  let queue: QueueFake;
  let events: ReturnType<typeof createEventsSpy>;
  let sessions: { revokeAllForUser: jest.Mock; create: jest.Mock };
  let consents: { hasCurrent: jest.Mock };
  let underage: { block: jest.Mock };
  let service: AccountDeletionService;
  let clock: ReturnType<typeof useFixedClock>;

  beforeEach(async () => {
    clock = useFixedClock();
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    // ioredis-mock instances share one in-memory store, so start each test empty.
    await (redis.getClient() as unknown as { flushall(): Promise<unknown> }).flushall();
    queue = createQueueFake();
    events = createEventsSpy();
    sessions = {
      revokeAllForUser: jest.fn(async () => undefined),
      create: jest.fn(async () => ({
        accessToken: 'at',
        refreshToken: 'rt',
        accessTokenExpiresAt: clock.now(),
      })),
    };
    consents = { hasCurrent: jest.fn(async () => true) };
    underage = { block: jest.fn(async () => undefined) };
    prisma.identity.findFirst.mockResolvedValue(null);
    service = new AccountDeletionService(
      prisma,
      redis,
      sessions as never,
      consents as never,
      underage as never,
      events,
      new UsersProducer(queue as never),
    );
  });

  beforeAll(() => Logger.overrideLogger(false));
  afterEach(useRealClock);

  describe('deleteAccount', () => {
    it('ACC-60: sets status deleted with deletedAt now and purgeAfter 30 days out', async () => {
      const now = clock.now();
      const purgeAt = new Date(now.getTime() + DELETION_GRACE_DAYS * DAY_MS);
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.ACTIVE } as never);

      const result = await service.deleteAccount('u1', '  found someone  ');

      expect(result).toEqual({ deletedAt: now, purgeAt });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: {
          status: MemberStatus.DELETED,
          deletedAt: now,
          purgeAfter: purgeAt,
          deletionReason: 'found someone',
          statusBeforeDeletion: MemberStatus.ACTIVE,
        },
      });
    });

    it('ACC-131: stores a blank or missing reason as null', async () => {
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.ACTIVE } as never);
      await service.deleteAccount('u1', '   ');
      await service.deleteAccount('u1');
      for (const [arg] of prisma.user.update.mock.calls) {
        expect((arg as { data: { deletionReason: unknown } }).data.deletionReason).toBeNull();
      }
    });

    it('ACC-39: revokes every session inside the same transaction', async () => {
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.ACTIVE } as never);
      await service.deleteAccount('u1');
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(sessions.revokeAllForUser).toHaveBeenCalledWith('u1', prisma);
    });

    it('ACC-61: schedules the purge job at purgeAfter with a per-date job id', async () => {
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.ACTIVE } as never);
      const { purgeAt } = await service.deleteAccount('u1');

      const [job] = queue.named(QUEUES.users.jobs.purgeAccount);
      expect(job?.data).toEqual({ userId: 'u1' });
      expect(job?.opts).toMatchObject({
        jobId: purgeJobId('u1', purgeAt),
        delay: DELETION_GRACE_DAYS * DAY_MS,
      });
    });

    it('ACC-60: emits users.deleted so other modules end matches and drop push tokens', async () => {
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.ACTIVE } as never);
      await service.deleteAccount('u1');
      expect(events.named(USER_EVENTS.deleted)).toEqual([
        { event: USER_EVENTS.deleted, payload: { userId: 'u1' } },
      ]);
    });

    it('ACC-63: queues the Apple grant revoke when an Apple identity holds a refresh token', async () => {
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.ACTIVE } as never);
      prisma.identity.findFirst.mockResolvedValue({ refreshTokenEnc: 'enc', clientId: 'com.app' } as never);

      await service.deleteAccount('u1');

      expect(prisma.identity.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: 'u1', provider: AuthProvider.APPLE }),
        }),
      );
      expect(queue.named(QUEUES.users.jobs.revokeAppleGrant).map((j) => j.data)).toEqual([
        { refreshTokenEnc: 'enc', clientId: 'com.app' },
      ]);
    });

    it('ACC-63: queues no Apple revoke without an Apple grant', async () => {
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.ACTIVE } as never);
      await service.deleteAccount('u1');
      expect(queue.named(QUEUES.users.jobs.revokeAppleGrant)).toHaveLength(0);
    });

    it('ACC-63: a failing Apple revoke enqueue does not block the deletion', async () => {
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.ACTIVE } as never);
      prisma.identity.findFirst.mockResolvedValue({ refreshTokenEnc: 'enc', clientId: 'com.app' } as never);
      queue.add.mockImplementation(async (name: string, data: unknown, opts?: Record<string, unknown>) => {
        if (name === QUEUES.users.jobs.revokeAppleGrant) throw new Error('redis down');
        queue.jobs.push({ name, data, opts });
        return { id: '1', name, data, opts };
      });

      await expect(service.deleteAccount('u1')).resolves.toBeDefined();
      expect(events.named(USER_EVENTS.deleted)).toHaveLength(1);
    });

    it.each([MemberStatus.SUSPENDED, MemberStatus.BANNED])(
      'ACC-64: allows deleting a %s account and keeps the status for restore',
      async (status) => {
        prisma.user.findUnique.mockResolvedValue({ status } as never);
        await service.deleteAccount('u1');
        expect(prisma.user.update).toHaveBeenCalledWith(
          expect.objectContaining({ data: expect.objectContaining({ statusBeforeDeletion: status }) }),
        );
      },
    );

    it('ACC-60: NOT_FOUND for an unknown member, with no side effects', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.deleteAccount('u1')).rejects.toMatchObject({ code: UserErrorCode.NOT_FOUND });
      expect(prisma.user.update).not.toHaveBeenCalled();
      expect(sessions.revokeAllForUser).not.toHaveBeenCalled();
      expect(queue.jobs).toHaveLength(0);
      expect(events.emitted).toHaveLength(0);
    });

    it('ACC-60: NOT_FOUND for an account that is already deleted', async () => {
      prisma.user.findUnique.mockResolvedValue({ status: MemberStatus.DELETED } as never);
      await expect(service.deleteAccount('u1')).rejects.toMatchObject({ code: UserErrorCode.NOT_FOUND });
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteUnderage', () => {
    const identities = [
      { provider: AuthProvider.GOOGLE, providerUserId: 'sub-1', email: 'kid@example.test' },
    ];

    it('P1.2: blocks the identities and deletes with purgeAfter now and no restore status, in one transaction', async () => {
      const now = clock.now();
      await service.deleteUnderage('u1', identities);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(underage.block).toHaveBeenCalledWith(identities, prisma);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { status: MemberStatus.DELETED, deletedAt: now, purgeAfter: now, statusBeforeDeletion: null },
      });
      expect(sessions.revokeAllForUser).toHaveBeenCalledWith('u1', prisma);
    });

    it('PRO-4a: schedules the purge at once (no grace) and emits users.deleted', async () => {
      const now = clock.now();
      await service.deleteUnderage('u1', identities);

      const [job] = queue.named(QUEUES.users.jobs.purgeAccount);
      expect(job?.opts).toMatchObject({ jobId: purgeJobId('u1', now), delay: 0 });
      expect(events.named(USER_EVENTS.deleted)).toHaveLength(1);
    });

    it('ACC-63: queues the Apple revoke for an underage Apple account', async () => {
      prisma.identity.findFirst.mockResolvedValue({ refreshTokenEnc: 'enc', clientId: 'com.app' } as never);
      await service.deleteUnderage('u1', identities);
      expect(queue.named(QUEUES.users.jobs.revokeAppleGrant)).toHaveLength(1);
    });

    it('P1.2: a failed block leaves nothing scheduled or emitted', async () => {
      underage.block.mockRejectedValue(new Error('db'));
      await expect(service.deleteUnderage('u1', identities)).rejects.toThrow('db');
      expect(queue.jobs).toHaveLength(0);
      expect(events.emitted).toHaveLength(0);
    });
  });

  describe('restoreAccount', () => {
    const device = { deviceId: 'd1' } as never;
    const meta = {} as never;

    const deletedUser = (o: Parameters<typeof buildUser>[0] = {}) =>
      buildUser({
        id: 'u1',
        status: MemberStatus.DELETED,
        deletedAt: clock.now(),
        purgeAfter: new Date(clock.now().getTime() + 10 * DAY_MS),
        deletionReason: 'bye',
        statusBeforeDeletion: MemberStatus.ACTIVE,
        ...o,
      });

    const arrange = async (user: ReturnType<typeof buildUser> | null, restoredStatus?: string) => {
      const token = (await issueRestoreToken(redis, 'u1'))!;
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.user.updateMany.mockResolvedValue({ count: 1 });
      prisma.user.findUniqueOrThrow.mockResolvedValue({
        ...(user ?? deletedUser()),
        status: restoredStatus ?? MemberStatus.ACTIVE,
      } as never);
      return token;
    };

    it('ACC-62: sets status back to active, clears the deletion fields and opens a session', async () => {
      const user = deletedUser();
      const token = await arrange(user);

      const result = await service.restoreAccount(token, device, meta);

      expect(prisma.user.updateMany).toHaveBeenCalledWith({
        where: { id: 'u1', status: MemberStatus.DELETED, purgedAt: null },
        data: {
          status: MemberStatus.ACTIVE,
          deletedAt: null,
          purgeAfter: null,
          deletionReason: null,
          statusBeforeDeletion: null,
        },
      });
      expect(sessions.create).toHaveBeenCalledWith('u1', device, meta);
      expect(result).toEqual({
        accessToken: 'at',
        refreshToken: 'rt',
        accessTokenExpiresAt: clock.now(),
        user: { id: 'u1', email: user.email, name: user.name, status: MemberStatus.ACTIVE },
        isNewUser: false,
        needsConsent: false,
      });
      expect(events.named(USER_EVENTS.restored)).toEqual([
        { event: USER_EVENTS.restored, payload: { userId: 'u1' } },
      ]);
    });

    it('ACC-62: restores to onboarding when onboarding never finished', async () => {
      const token = await arrange(deletedUser({ onboardingCompletedAt: null }), MemberStatus.ONBOARDING);
      const result = await service.restoreAccount(token, device, meta);
      expect(prisma.user.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: MemberStatus.ONBOARDING }) }),
      );
      expect(result.user.status).toBe(MemberStatus.ONBOARDING);
    });

    it('ACC-62: reports needsConsent when the current legal documents are not accepted', async () => {
      consents.hasCurrent.mockResolvedValue(false);
      const token = await arrange(deletedUser());
      expect((await service.restoreAccount(token, device, meta)).needsConsent).toBe(true);
    });

    it('ACC-62: cancels the pending purge job', async () => {
      const user = deletedUser();
      const token = await arrange(user);
      const job = jobHandle();
      queue.getJob.mockResolvedValue(job as never);

      await service.restoreAccount(token, device, meta);

      expect(queue.getJob).toHaveBeenCalledWith(purgeJobId('u1', user.purgeAfter!));
      expect(job.remove).toHaveBeenCalled();
    });

    it('ACC-62: leaves a purge job that is already running (it re-checks the row)', async () => {
      const token = await arrange(deletedUser());
      const job = jobHandle({ active: true });
      queue.getJob.mockResolvedValue(job as never);
      await service.restoreAccount(token, device, meta);
      expect(job.remove).not.toHaveBeenCalled();
    });

    it('ACC-62: a failing purge cancel does not block the restore', async () => {
      const token = await arrange(deletedUser());
      queue.getJob.mockRejectedValue(new Error('redis down') as never);
      await expect(service.restoreAccount(token, device, meta)).resolves.toMatchObject({ accessToken: 'at' });
    });

    it('MOD-32: a ban in force at deletion survives: ACCOUNT_BANNED and the row stays deleted', async () => {
      const token = await arrange(deletedUser({ statusBeforeDeletion: MemberStatus.BANNED }));
      await expect(service.restoreAccount(token, device, meta)).rejects.toMatchObject({
        code: UserErrorCode.ACCOUNT_BANNED,
      });
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
      expect(sessions.create).not.toHaveBeenCalled();
    });

    it('MOD-32: a suspension in force at deletion comes back and the sign-in is refused with ACCOUNT_SUSPENDED', async () => {
      const until = new Date(clock.now().getTime() + 5 * DAY_MS);
      const token = await arrange(
        deletedUser({ statusBeforeDeletion: MemberStatus.SUSPENDED, suspendedUntil: until }),
      );

      await expect(service.restoreAccount(token, device, meta)).rejects.toMatchObject({
        response: expect.objectContaining({ code: AuthErrorCode.ACCOUNT_SUSPENDED }),
      });
      expect(prisma.user.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: MemberStatus.SUSPENDED }) }),
      );
      expect(sessions.create).not.toHaveBeenCalled();
    });

    it('MOD-32: a suspension that has already ended restores with a session', async () => {
      const token = await arrange(
        deletedUser({
          statusBeforeDeletion: MemberStatus.SUSPENDED,
          suspendedUntil: new Date(clock.now().getTime() - DAY_MS),
        }),
        MemberStatus.SUSPENDED,
      );
      await expect(service.restoreAccount(token, device, meta)).resolves.toMatchObject({ accessToken: 'at' });
    });

    it('ACC-62: RESTORE_UNAVAILABLE for an unknown token', async () => {
      await expect(service.restoreAccount('nope', device, meta)).rejects.toMatchObject({
        code: UserErrorCode.RESTORE_UNAVAILABLE,
      });
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('ACC-62: RESTORE_UNAVAILABLE when the token is reused (single use)', async () => {
      const token = await arrange(deletedUser());
      await service.restoreAccount(token, device, meta);
      await expect(service.restoreAccount(token, device, meta)).rejects.toMatchObject({
        code: UserErrorCode.RESTORE_UNAVAILABLE,
      });
    });

    it.each([
      ['the user is gone', () => null],
      ['the account is not deleted', () => buildUser({ id: 'u1', status: MemberStatus.ACTIVE })],
      [
        'the account was purged',
        () =>
          buildUser({
            id: 'u1',
            status: MemberStatus.DELETED,
            purgeAfter: new Date(Date.now() + DAY_MS),
            purgedAt: new Date(),
          }),
      ],
      [
        'purgeAfter is missing',
        () => buildUser({ id: 'u1', status: MemberStatus.DELETED, purgeAfter: null }),
      ],
      [
        'the 30 days are over',
        () => buildUser({ id: 'u1', status: MemberStatus.DELETED, purgeAfter: new Date(Date.now() - 1) }),
      ],
      [
        'the grace ends right now',
        () => buildUser({ id: 'u1', status: MemberStatus.DELETED, purgeAfter: new Date(Date.now()) }),
      ],
    ])('ACC-62: RESTORE_UNAVAILABLE when %s', async (_label, user) => {
      const token = await arrange(user());
      await expect(service.restoreAccount(token, device, meta)).rejects.toMatchObject({
        code: UserErrorCode.RESTORE_UNAVAILABLE,
      });
      expect(prisma.user.updateMany).not.toHaveBeenCalled();
      expect(sessions.create).not.toHaveBeenCalled();
    });

    it('ACC-62: RESTORE_UNAVAILABLE when the purge won the race (conditional update hits no row)', async () => {
      const token = await arrange(deletedUser());
      prisma.user.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.restoreAccount(token, device, meta)).rejects.toMatchObject({
        code: UserErrorCode.RESTORE_UNAVAILABLE,
      });
      expect(events.named(USER_EVENTS.restored)).toHaveLength(0);
      expect(sessions.create).not.toHaveBeenCalled();
    });
  });

  describe('requeueOverduePurges', () => {
    it('ACC-108: picks deleted, unpurged accounts past purgeAfter by more than an hour, oldest first, 500 per run', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      await service.requeueOverduePurges();
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: {
          status: MemberStatus.DELETED,
          purgedAt: null,
          purgeAfter: { lt: new Date(clock.now().getTime() - 60 * 60_000) },
        },
        select: { id: true, purgeAfter: true },
        orderBy: { purgeAfter: 'asc' },
        take: 500,
      });
    });

    it('ACC-108: re-adds a missing job with the same id, replaces a failed one, leaves a healthy one', async () => {
      const at = new Date(clock.now().getTime() - 2 * 60 * 60_000);
      prisma.user.findMany.mockResolvedValue([
        { id: 'missing', purgeAfter: at },
        { id: 'failed', purgeAfter: at },
        { id: 'waiting', purgeAfter: at },
        { id: 'no-date', purgeAfter: null },
      ] as never);
      const failed = jobHandle({ failed: true });
      const waiting = jobHandle();
      queue.getJob.mockImplementation((async (id: string) =>
        id === purgeJobId('failed', at)
          ? failed
          : id === purgeJobId('waiting', at)
            ? waiting
            : undefined) as never);

      expect(await service.requeueOverduePurges()).toBe(2);
      expect(queue.named(QUEUES.users.jobs.purgeAccount)).toEqual([
        expect.objectContaining({
          data: { userId: 'missing' },
          opts: expect.objectContaining({ jobId: purgeJobId('missing', at), delay: 0 }),
        }),
        expect.objectContaining({
          data: { userId: 'failed' },
          opts: expect.objectContaining({ jobId: purgeJobId('failed', at), delay: 0 }),
        }),
      ]);
      expect(failed.remove).toHaveBeenCalled();
      expect(waiting.remove).not.toHaveBeenCalled();
    });
  });
});
