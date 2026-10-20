import { EventEmitter2 } from '@nestjs/event-emitter';
import { ModerationPriority, UserFlagType } from '@repo/core';
import type { UserFlag } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import {
  createEventsSpy,
  createPrismaMock,
  createTestingModule,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
} from '@test/index';
import { UserFlagResolution } from '../safety.constants';
import { SAFETY_EVENTS } from '../safety.events';
import { SafetyFlagsService } from './safety-flags.service';

const USER = 'aaaaaaaa-0000-4000-8000-000000000001';

function buildFlag(o: Partial<UserFlag> = {}): UserFlag {
  return {
    id: uuid(),
    userId: USER,
    type: UserFlagType.LIKE_EVERYONE,
    priority: ModerationPriority.NORMAL,
    details: null,
    resolvedAt: null,
    resolution: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...o,
  } as UserFlag;
}

describe('SafetyFlagsService', () => {
  let service: SafetyFlagsService;
  let prisma: PrismaMock;
  let events: ReturnType<typeof createEventsSpy>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    events = createEventsSpy();
    const module = await createTestingModule(
      [SafetyFlagsService],
      [
        { token: PrismaService, useValue: prisma },
        { token: EventEmitter2, useValue: events },
      ],
    );
    service = module.get(SafetyFlagsService);
    prisma.userFlag.findFirst.mockResolvedValue(null);
    prisma.userFlag.create.mockImplementation((async ({ data }: { data: Partial<UserFlag> }) =>
      buildFlag({ ...data, id: 'new' })) as never);
  });

  afterEach(useRealClock);

  describe('raise', () => {
    it('creates a flag and emits flagged', async () => {
      const flag = await service.raise(USER, UserFlagType.RATE_LIMITED, ModerationPriority.NORMAL, {
        cap: 'x',
      });
      expect(prisma.userFlag.create).toHaveBeenCalledWith({
        data: {
          userId: USER,
          type: UserFlagType.RATE_LIMITED,
          priority: ModerationPriority.NORMAL,
          details: { cap: 'x' },
        },
      });
      expect(events.named(SAFETY_EVENTS.flagged)[0]!.payload).toEqual({
        flagId: flag.id,
        userId: USER,
        type: UserFlagType.RATE_LIMITED,
      });
    });

    it('returns the open flag of that type instead of a second one', async () => {
      const open = buildFlag();
      prisma.userFlag.findFirst.mockResolvedValue(open);
      await expect(service.raise(USER, UserFlagType.LIKE_EVERYONE)).resolves.toBe(open);
      expect(prisma.userFlag.create).not.toHaveBeenCalled();
      expect(events.emitted).toHaveLength(0);
    });

    it('raises an open normal flag to urgent', async () => {
      const open = buildFlag();
      prisma.userFlag.findFirst.mockResolvedValue(open);
      await service.raise(USER, UserFlagType.LIKE_EVERYONE, ModerationPriority.URGENT);
      expect(prisma.userFlag.update).toHaveBeenCalledWith({
        where: { id: open.id },
        data: { priority: ModerationPriority.URGENT },
      });
    });
  });

  it('resolve closes the open flag and says whether there was one (SAF-22, SAF-28)', async () => {
    prisma.userFlag.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    await expect(service.resolve(USER, UserFlagType.AUTO_HIDDEN, UserFlagResolution.DISMISS)).resolves.toBe(
      true,
    );
    await expect(service.resolve(USER, UserFlagType.AUTO_HIDDEN, UserFlagResolution.DISMISS)).resolves.toBe(
      false,
    );
    expect(prisma.userFlag.updateMany).toHaveBeenCalledWith({
      where: { userId: USER, type: UserFlagType.AUTO_HIDDEN, resolvedAt: null },
      data: { resolvedAt: expect.any(Date), resolution: UserFlagResolution.DISMISS },
    });
  });

  describe('checkLikeRatio', () => {
    const stats = (total: number, likes: number) =>
      prisma.$queryRaw.mockResolvedValue([{ total: BigInt(total), likes: BigInt(likes) }]);

    it('flags 200+ swipes with a like ratio above 95 % (SAF-26)', async () => {
      stats(200, 191);
      await expect(service.checkLikeRatio(USER)).resolves.toBe(true);
      expect(prisma.userFlag.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: UserFlagType.LIKE_EVERYONE,
          priority: ModerationPriority.NORMAL,
        }),
      });
    });

    it('does not flag exactly 95 % (strictly above, SAF-26)', async () => {
      stats(200, 190);
      await expect(service.checkLikeRatio(USER)).resolves.toBe(false);
    });

    it('does not flag under 200 swipes (SAF-26)', async () => {
      stats(199, 199);
      await expect(service.checkLikeRatio(USER)).resolves.toBe(false);
      expect(prisma.userFlag.findFirst).not.toHaveBeenCalled();
    });

    it('skips while a flag is open or within 30 days of a clear (SAF-28)', async () => {
      const { now } = useFixedClock();
      stats(500, 500);
      prisma.userFlag.findFirst.mockResolvedValue({ id: 'f1' } as never);
      await expect(service.checkLikeRatio(USER, now())).resolves.toBe(false);
      expect(prisma.userFlag.findFirst).toHaveBeenCalledWith({
        where: {
          userId: USER,
          type: UserFlagType.LIKE_EVERYONE,
          OR: [
            { resolvedAt: null },
            {
              resolution: UserFlagResolution.CLEAR,
              resolvedAt: { gt: new Date(now().getTime() - 30 * 86400_000) },
            },
          ],
        },
        select: { id: true },
      });
      expect(prisma.userFlag.create).not.toHaveBeenCalled();
    });

    it('no swipes at all is not flagged', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await expect(service.checkLikeRatio(USER)).resolves.toBe(false);
    });
  });

  it('nightly pass checks everyone who swiped and survives errors (SAF-26)', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ swiper_id: 'u1' }])
      .mockResolvedValueOnce([{ total: 300n, likes: 300n }]);
    await service.nightlyLikeRatio();
    expect(prisma.userFlag.create).toHaveBeenCalledTimes(1);
    prisma.$queryRaw.mockRejectedValueOnce(new Error('db'));
    await expect(service.nightlyLikeRatio()).resolves.toBeUndefined();
  });

  it('a reached daily cap raises RATE_LIMITED', async () => {
    await service.onCapReached({ userId: USER, cap: 'swipes.perDay' });
    expect(prisma.userFlag.create).toHaveBeenCalledWith({
      data: {
        userId: USER,
        type: UserFlagType.RATE_LIMITED,
        priority: ModerationPriority.NORMAL,
        details: { cap: 'swipes.perDay' },
      },
    });
  });

  it('suspected spam raises RATE_LIMITED with the conversation (CHA-32)', async () => {
    await service.onSpamSuspected({ userId: USER, conversationId: 'c1' } as never);
    expect(prisma.userFlag.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: UserFlagType.RATE_LIMITED,
        details: { cap: 'messages.spam', conversationId: 'c1' },
      }),
    });
  });

  describe('onSentAnyway', () => {
    const event = { userId: USER, conversationId: 'c1', messageId: 'm1' };

    it('records the confirmation and flags at the 5th within 7 days (CHA-65, CHA-66)', async () => {
      prisma.offensiveSendConfirmation.count.mockResolvedValue(5);
      await service.onSentAnyway(event as never);
      expect(prisma.offensiveSendConfirmation.create).toHaveBeenCalledWith({ data: event });
      expect(prisma.userFlag.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          type: UserFlagType.OFFENSIVE_MESSAGES,
          details: { count: 5, windowDays: 7 },
        }),
      });
    });

    it('does not flag the 4th (CHA-66)', async () => {
      prisma.offensiveSendConfirmation.count.mockResolvedValue(4);
      await service.onSentAnyway(event as never);
      expect(prisma.userFlag.create).not.toHaveBeenCalled();
    });
  });

  it('purges "Send anyway" rows older than 90 days (CHA-65)', async () => {
    const { now } = useFixedClock();
    await service.purgeOldSentAnyway();
    expect(prisma.offensiveSendConfirmation.deleteMany).toHaveBeenCalledWith({
      where: { createdAt: { lt: new Date(now().getTime() - 90 * 86400_000) } },
    });
  });

  it('the account purge takes the member rows (CHA-65)', async () => {
    await service.onPurged({ userId: USER } as never);
    expect(prisma.offensiveSendConfirmation.deleteMany).toHaveBeenCalledWith({ where: { userId: USER } });
  });
});
