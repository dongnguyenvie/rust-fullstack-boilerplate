import { getQueueToken } from '@nestjs/bullmq';
import { DevicePlatform, NotificationErrorCode } from '@repo/core';
import {
  buildUser,
  createPrismaMock,
  createQueueFake,
  createRedisServiceFake,
  createTestingModule,
  type PrismaMock,
  type QueueFake,
  useFixedClock,
  useRealClock,
} from '@test/index';
import { PrismaService } from '@core/prisma/prisma.service';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { RedisService } from '@core/redis/redis.service';
import { QUEUES } from '@jobs/contracts';
import { NotificationsProducer } from '@jobs/producers';
import { MATCH_EXPIRY } from '@modules/matches';
import { NOTIFICATION_LIMITS, NotificationType, notificationKeys } from './notifications.constants';
import { NotificationsService } from './notifications.service';

// expo-server-sdk ships ESM only; the token check is the only part this service uses.
jest.mock('expo-server-sdk', () => ({
  Expo: { isExpoPushToken: (t: unknown) => typeof t === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(t) },
}));

const TOKEN = 'ExponentPushToken[abc123]';

describe('NotificationsService', () => {
  let service: NotificationsService;
  let prisma: PrismaMock;
  let queue: QueueFake;
  let redis: RedisService;
  let limiter: { consume: jest.Mock };

  beforeEach(async () => {
    prisma = createPrismaMock();
    queue = createQueueFake();
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store per host:port.
    limiter = { consume: jest.fn().mockResolvedValue(true) };
    const module = await createTestingModule(
      [NotificationsService, NotificationsProducer],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: RateLimiterService, useValue: limiter },
        { token: getQueueToken(QUEUES.notifications.name), useValue: queue },
      ],
    );
    service = module.get(NotificationsService);
  });

  afterEach(useRealClock);

  const pushes = () => queue.named(QUEUES.notifications.jobs.push);

  describe('registerPushToken', () => {
    it('NTF-7: refuses a token that is not an Expo push token (INVALID_PUSH_TOKEN)', async () => {
      await expect(
        service.registerPushToken('u1', 'not-a-token', 'd1', DevicePlatform.IOS),
      ).rejects.toMatchObject({
        code: NotificationErrorCode.INVALID_PUSH_TOKEN,
      });
      expect(prisma.pushToken.upsert).not.toHaveBeenCalled();
    });

    it('NTF-8: upserts one row per (member, device), stores the language and clears disabledAt', async () => {
      const { now } = useFixedClock();
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 'u1', locale: 'vi' }));
      await expect(service.registerPushToken('u1', TOKEN, 'd1', DevicePlatform.ANDROID)).resolves.toBe(true);
      expect(prisma.pushToken.upsert).toHaveBeenCalledWith({
        where: { userId_deviceId: { userId: 'u1', deviceId: 'd1' } },
        create: {
          userId: 'u1',
          deviceId: 'd1',
          token: TOKEN,
          platform: DevicePlatform.ANDROID,
          locale: 'vi',
          lastSeenAt: now(),
        },
        update: {
          token: TOKEN,
          platform: DevicePlatform.ANDROID,
          locale: 'vi',
          lastSeenAt: now(),
          disabledAt: null,
        },
      });
    });

    it('NTF-8: moves a token held by another member or device to this one', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await service.registerPushToken('u1', TOKEN, 'd1', DevicePlatform.IOS);
      expect(prisma.pushToken.deleteMany).toHaveBeenCalledWith({
        where: { token: TOKEN, NOT: { userId: 'u1', deviceId: 'd1' } },
      });
      // Unknown language falls back to EN.
      expect(prisma.pushToken.upsert.mock.calls[0]![0].create).toMatchObject({ locale: 'en' });
    });
  });

  it('unregisterPushToken deletes only the member row for that token', async () => {
    await expect(service.unregisterPushToken('u1', TOKEN)).resolves.toBe(true);
    expect(prisma.pushToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1', token: TOKEN } });
  });

  describe('preferences', () => {
    it('NTF-13: a member with no row has every toggle on', async () => {
      prisma.notificationPreference.findUnique.mockResolvedValue(null);
      await expect(service.preferences('u1')).resolves.toEqual({
        newMatch: true,
        newMessage: true,
        superLike: true,
        accountUpdates: true,
      });
    });

    it('NTF-13: returns the stored toggles', async () => {
      prisma.notificationPreference.findUnique.mockResolvedValue({
        userId: 'u1',
        newMatch: false,
        newMessage: true,
        superLike: false,
        accountUpdates: true,
      } as never);
      await expect(service.preferences('u1')).resolves.toEqual({
        newMatch: false,
        newMessage: true,
        superLike: false,
        accountUpdates: true,
      });
    });

    it('NTF-13: an update writes only the toggles that were sent', async () => {
      prisma.notificationPreference.upsert.mockResolvedValue({
        userId: 'u1',
        newMatch: true,
        newMessage: false,
        superLike: true,
        accountUpdates: true,
      } as never);
      const result = await service.updatePreferences('u1', { newMessage: false, superLike: null } as never);
      expect(prisma.notificationPreference.upsert).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        create: { userId: 'u1', newMessage: false },
        update: { newMessage: false },
      });
      expect(result).toEqual({ newMatch: true, newMessage: false, superLike: true, accountUpdates: true });
    });
  });

  it('NTF-10: purges tokens not seen for 90 days', async () => {
    const { now } = useFixedClock();
    prisma.pushToken.deleteMany.mockResolvedValue({ count: 3 });
    await expect(service.purgeStaleTokens()).resolves.toBe(3);
    const cutoff = new Date(now().getTime() - 90 * 24 * 3600 * 1000);
    expect(prisma.pushToken.deleteMany).toHaveBeenCalledWith({ where: { lastSeenAt: { lt: cutoff } } });
  });

  describe('NTF-9: sign-out and deletion drop tokens', () => {
    it('sign-out on a device deletes only that device token', async () => {
      await service.onSignedOut({ userId: 'u1', deviceId: 'd1' } as never);
      expect(prisma.pushToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1', deviceId: 'd1' } });
    });

    it('sign-out everywhere and deletion delete every token', async () => {
      await service.onSignedOutEverywhere({ userId: 'u1' } as never);
      await service.onUserDeleted({ userId: 'u1' } as never);
      expect(prisma.pushToken.deleteMany).toHaveBeenNthCalledWith(1, { where: { userId: 'u1' } });
      expect(prisma.pushToken.deleteMany).toHaveBeenNthCalledWith(2, { where: { userId: 'u1' } });
    });

    it('the purge also deletes the preferences', async () => {
      await service.onUserPurged({ userId: 'u1' } as never);
      expect(prisma.pushToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
      expect(prisma.notificationPreference.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
    });

    it('a database failure while dropping tokens is logged, not thrown', async () => {
      prisma.pushToken.deleteMany.mockRejectedValue(new Error('db down'));
      await expect(service.onSignedOutEverywhere({ userId: 'u1' } as never)).resolves.toBeUndefined();
    });
  });

  describe('triggers', () => {
    it('new_match goes to both members, once each by job id (P5.4)', async () => {
      await service.onMatchCreated({ matchId: 'm1', userLowId: 'a', userHighId: 'b' } as never);
      expect(pushes().map((j) => [j.data, j.opts?.jobId])).toEqual([
        [
          { type: NotificationType.NEW_MATCH, recipientId: 'a', actorId: 'b', matchId: 'm1' },
          'notifications:push:match-m1-a',
        ],
        [
          { type: NotificationType.NEW_MATCH, recipientId: 'b', actorId: 'a', matchId: 'm1' },
          'notifications:push:match-m1-b',
        ],
      ]);
    });

    it('MAT-65: a match with expiresAt also queues match_expiring to both, 3 h before the end', async () => {
      const { now } = useFixedClock();
      const expiresAt = new Date(now().getTime() + 24 * 3600 * 1000);
      await service.onMatchCreated({ matchId: 'm1', userLowId: 'a', userHighId: 'b', expiresAt } as never);
      const expiring = pushes().filter(
        (j) => (j.data as { type: string }).type === NotificationType.MATCH_EXPIRING,
      );
      expect(expiring).toHaveLength(2);
      expect(expiring[0]).toMatchObject({
        data: { recipientId: 'a', actorId: 'b', matchId: 'm1', expiresAt: expiresAt.getTime() },
        opts: {
          jobId: `notifications:push:match-expiring-m1-a-${expiresAt.getTime()}`,
          delay: 24 * 3600 * 1000 - MATCH_EXPIRY.reminderLeadMs,
        },
      });
      expect(expiring[1]).toMatchObject({ data: { recipientId: 'b', actorId: 'a' } });
    });

    it('MAT-65: no reminder when the reminder time has already passed', async () => {
      const { now } = useFixedClock();
      const expiresAt = new Date(now().getTime() + MATCH_EXPIRY.reminderLeadMs - 1);
      await service.onMatchExtended({ matchId: 'm1', userLowId: 'a', userHighId: 'b', expiresAt } as never);
      expect(pushes()).toHaveLength(0);
    });

    it('MAT-65: an extension queues a reminder for the new expiry time', async () => {
      const { now } = useFixedClock();
      const expiresAt = new Date(now().getTime() + 10 * 3600 * 1000);
      await service.onMatchExtended({ matchId: 'm1', userLowId: 'a', userHighId: 'b', expiresAt } as never);
      expect(pushes().map((j) => j.opts?.jobId)).toEqual([
        `notifications:push:match-expiring-m1-a-${expiresAt.getTime()}`,
        `notifications:push:match-expiring-m1-b-${expiresAt.getTime()}`,
      ]);
    });

    it('new_message goes to the other member with the preview capped at 80 characters', async () => {
      await service.onMessageSent({
        messageId: 'msg1',
        matchId: 'm1',
        conversationId: 'c1',
        senderId: 'a',
        recipientId: 'b',
        text: 'x'.repeat(200),
      } as never);
      expect(pushes()[0]).toMatchObject({
        data: {
          type: NotificationType.NEW_MESSAGE,
          recipientId: 'b',
          actorId: 'a',
          conversationId: 'c1',
          text: 'x'.repeat(NOTIFICATION_LIMITS.previewMax),
        },
        opts: { jobId: 'notifications:push:message-msg1' },
      });
    });

    it('new_message without text (photo) carries a null preview', async () => {
      await service.onMessageSent({
        messageId: 'msg1',
        matchId: 'm1',
        conversationId: 'c1',
        senderId: 'a',
        recipientId: 'b',
      } as never);
      expect(pushes()[0]!.data).toMatchObject({ text: null });
    });

    it('CHA-116: a ringing call queues incoming_call to the callee', async () => {
      await service.onCallRinging({
        callId: 'k1',
        callerId: 'a',
        calleeId: 'b',
        conversationId: 'c1',
      } as never);
      expect(pushes()[0]).toMatchObject({
        data: {
          type: NotificationType.INCOMING_CALL,
          recipientId: 'b',
          actorId: 'a',
          callId: 'k1',
          conversationId: 'c1',
        },
        opts: { jobId: 'notifications:push:call-k1' },
      });
    });

    it('CHA-117: a missed call queues missed_call to the callee', async () => {
      await service.onCallMissed({
        callId: 'k1',
        callerId: 'a',
        calleeId: 'b',
        conversationId: 'c1',
      } as never);
      expect(pushes()[0]).toMatchObject({
        data: { type: NotificationType.MISSED_CALL, recipientId: 'b', actorId: 'a' },
        opts: { jobId: 'notifications:push:missed-call-k1' },
      });
    });

    it('NTF-27: verification_decided goes to the member, one per request', async () => {
      await service.onVerificationDecided({ userId: 'u1', requestId: 'r1' } as never);
      expect(pushes()[0]).toMatchObject({
        data: {
          type: NotificationType.VERIFICATION_DECIDED,
          recipientId: 'u1',
          actorId: 'u1',
          verificationRequestId: 'r1',
        },
        opts: { jobId: 'notifications:push:verification-r1' },
      });
    });

    it('a queue failure is logged and swallowed', async () => {
      queue.add.mockRejectedValueOnce(new Error('redis down'));
      await expect(
        service.onVerificationDecided({ userId: 'u1', requestId: 'r1' } as never),
      ).resolves.toBeUndefined();
    });
  });

  describe('super like (NTF-4)', () => {
    const event = (swipeId: string, swiperId = 's1', targetId = 't1') =>
      ({ swipeId, swiperId, targetId }) as never;

    beforeEach(() => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ id: 't1', timeZone: 'Asia/Ho_Chi_Minh' }));
    });

    it('queues one super_like push for the receiver', async () => {
      useFixedClock();
      await service.onSuperLiked(event('sw1'));
      expect(pushes()).toEqual([
        expect.objectContaining({
          data: { type: NotificationType.SUPER_LIKE, recipientId: 't1', actorId: 's1' },
          opts: { jobId: 'notifications:push:super-like-sw1' },
        }),
      ]);
      expect(limiter.consume).toHaveBeenCalledWith(
        notificationKeys.superLikeDay('t1', '2026-03-15'),
        NOTIFICATION_LIMITS.superLikePerDay,
        24 * 60 * 60,
      );
    });

    it('at most one push per sender-receiver pair', async () => {
      await service.onSuperLiked(event('sw1'));
      await service.onSuperLiked(event('sw2'));
      expect(pushes()).toHaveLength(1);
      await service.onSuperLiked(event('sw3', 's2'));
      expect(pushes()).toHaveLength(2);
    });

    it('nothing once the receiver reached 10 today (ENG-89)', async () => {
      limiter.consume.mockResolvedValue(false);
      await service.onSuperLiked(event('sw1'));
      expect(pushes()).toHaveLength(0);
    });

    it('a super like that completed a match sends nothing (new_match covers it)', async () => {
      await service.onSuperLiked({ swipeId: 'sw1', swiperId: 's1', targetId: 't1', matchId: 'm1' } as never);
      expect(pushes()).toHaveLength(0);
      expect(limiter.consume).not.toHaveBeenCalled();
    });

    it('Redis down: sends rather than drops', async () => {
      jest.spyOn(redis, 'getClient').mockImplementation(() => {
        throw new Error('redis down');
      });
      await service.onSuperLiked(event('sw1'));
      expect(pushes()).toHaveLength(1);
    });
  });
});
