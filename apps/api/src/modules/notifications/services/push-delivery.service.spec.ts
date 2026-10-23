import { getQueueToken } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { CallStatus, DevicePlatform, MemberStatus, SwipeAction } from '@repo/core';
import {
  createConfigFake,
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
import { RedisService } from '@core/redis/redis.service';
import { NOTIFICATIONS_JOBS, NOTIFICATIONS_QUEUE, type PushJob } from '../jobs/notifications.jobs';
import { ChatsService } from '@modules/chats/chats.service';
import { VerificationStatus } from '@modules/moderation/verification.constants';
import { BLOCK_CHECKER } from '@modules/profiles';
import { NOTIFICATION_LIMITS, NotificationType, notificationKeys } from '../notifications.constants';
import { PushDeliveryService } from './push-delivery.service';

// expo-server-sdk ships ESM only. The static token check mirrors the real one; the client calls are stubs per test.
jest.mock('expo-server-sdk', () => ({
  Expo: class {
    static isExpoPushToken = (t: unknown) => typeof t === 'string' && /^Expo(nent)?PushToken\[.+\]$/.test(t);
    chunkPushNotifications = jest.fn((messages: unknown[]) => [messages]);
    sendPushNotificationsAsync = jest.fn();
    chunkPushNotificationReceiptIds = jest.fn((ids: string[]) => [ids]);
    getPushNotificationReceiptsAsync = jest.fn();
    constructor(readonly options: unknown) {}
  },
}));
// Keep the chats and profiles module graphs out of this unit.
jest.mock('@modules/chats/chats.service', () => ({ ChatsService: class {} }));
jest.mock('@modules/profiles', () => ({ BLOCK_CHECKER: Symbol('BLOCK_CHECKER') }));

const IOS = 'ExponentPushToken[ios]';
const ANDROID = 'ExponentPushToken[android]';

interface ExpoStub {
  options: unknown;
  chunkPushNotifications: jest.Mock;
  sendPushNotificationsAsync: jest.Mock;
  chunkPushNotificationReceiptIds: jest.Mock;
  getPushNotificationReceiptsAsync: jest.Mock;
}

describe('PushDeliveryService', () => {
  let service: PushDeliveryService;
  let prisma: PrismaMock;
  let queue: QueueFake;
  let redis: RedisService;
  let chats: { isViewing: jest.Mock; unreadSummary: jest.Mock };
  let blocks: { blockedAmong: jest.Mock };
  let expo: ExpoStub;

  beforeEach(async () => {
    prisma = createPrismaMock();
    queue = createQueueFake();
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store per host:port.
    chats = {
      isViewing: jest.fn().mockResolvedValue(false),
      unreadSummary: jest.fn().mockResolvedValue({ messages: 4 }),
    };
    blocks = { blockedAmong: jest.fn().mockResolvedValue(new Set()) };
    const module = await createTestingModule(
      [PushDeliveryService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: ChatsService, useValue: chats },
        { token: ConfigService, useValue: createConfigFake({ 'push.expoAccessToken': 'expo-secret' }) },
        { token: getQueueToken(NOTIFICATIONS_QUEUE), useValue: queue },
        { token: BLOCK_CHECKER, useValue: blocks },
      ],
    );
    service = module.get(PushDeliveryService);
    expo = (service as unknown as { expo: ExpoStub }).expo;
    expo.sendPushNotificationsAsync.mockImplementation(async (chunk: unknown[]) =>
      chunk.map((_, i) => ({ status: 'ok', id: `ticket-${i}` })),
    );

    // Defaults: both members pushable, no preference row, one iOS token, a live match and conversation.
    prisma.user.findMany.mockResolvedValue([
      { id: 'r', locale: 'en', firstName: 'Lan' },
      { id: 'a', locale: 'vi', firstName: 'Minh' },
    ] as never);
    prisma.notificationPreference.findUnique.mockResolvedValue(null);
    prisma.pushToken.findMany.mockResolvedValue([{ token: IOS, platform: DevicePlatform.IOS }] as never);
    prisma.match.findUnique.mockResolvedValue({ unmatchedAt: null, expiresAt: null } as never);
    prisma.conversation.findUnique.mockResolvedValue({ closedAt: null, matchId: 'm1' } as never);
    prisma.conversation.findFirst.mockResolvedValue(null);
    prisma.callSession.findUnique.mockResolvedValue({ status: CallStatus.RINGING } as never);
    prisma.swipe.findUnique.mockResolvedValue({ action: SwipeAction.SUPER_LIKE } as never);
    prisma.verificationRequest.findUnique.mockResolvedValue({
      userId: 'r',
      status: VerificationStatus.APPROVED,
    } as never);
  });

  afterEach(useRealClock);

  const job = (type: NotificationType, extra: Partial<PushJob> = {}): PushJob => ({
    type,
    recipientId: 'r',
    actorId: 'a',
    ...(type === NotificationType.NEW_MATCH && { matchId: 'm1' }),
    ...((type === NotificationType.NEW_MESSAGE || type === NotificationType.MISSED_CALL) && {
      matchId: 'm1',
      conversationId: 'c1',
    }),
    ...(type === NotificationType.INCOMING_CALL && { callId: 'k1', conversationId: 'c1' }),
    ...extra,
  });
  const sentMessages = () =>
    expo.sendPushNotificationsAsync.mock.calls.flatMap(([chunk]) => chunk as Record<string, unknown>[]);

  it('builds the Expo client with the configured access token', () => {
    expect(expo.options).toEqual({ accessToken: 'expo-secret' });
  });

  describe('quiet rules', () => {
    it('rule 1/3: only active, paused or hidden members are looked up', async () => {
      await service.deliver(job(NotificationType.NEW_MATCH));
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: ['r', 'a'] },
          status: { in: [MemberStatus.ACTIVE, MemberStatus.PAUSED, MemberStatus.HIDDEN] },
        },
        select: { id: true, locale: true, firstName: true },
      });
    });

    it('rule 1: no push when the recipient is no longer pushable', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 'a', locale: 'en', firstName: 'Minh' }] as never);
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(false);
      expect(expo.sendPushNotificationsAsync).not.toHaveBeenCalled();
    });

    it('rule 1: no push when the actor is gone (suspended, banned, deleted)', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 'r', locale: 'en', firstName: 'Lan' }] as never);
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(false);
    });

    it('rule 2: no push between blocked members', async () => {
      blocks.blockedAmong.mockResolvedValue(new Set(['a']));
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(false);
      expect(blocks.blockedAmong).toHaveBeenCalledWith('r', ['a']);
    });

    it('rule 4: no new_match push once the pair unmatched', async () => {
      prisma.match.findUnique.mockResolvedValue({ unmatchedAt: new Date() } as never);
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(false);
    });

    it('rule 4: no new_match push when the match row is gone', async () => {
      prisma.match.findUnique.mockResolvedValue(null);
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(false);
    });

    it('rule 5: no push when the member has no usable token', async () => {
      prisma.pushToken.findMany.mockResolvedValue([
        { token: 'garbage', platform: DevicePlatform.IOS },
      ] as never);
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(false);
      expect(prisma.pushToken.findMany).toHaveBeenCalledWith({ where: { userId: 'r', disabledAt: null } });
      expect(expo.sendPushNotificationsAsync).not.toHaveBeenCalled();
    });
  });

  describe('NTF-13 / NTF-14: per-type settings', () => {
    it.each([
      [NotificationType.NEW_MATCH, 'newMatch'],
      [NotificationType.MATCH_EXPIRING, 'newMatch'],
      [NotificationType.NEW_MESSAGE, 'newMessage'],
      [NotificationType.INCOMING_CALL, 'newMessage'],
      [NotificationType.MISSED_CALL, 'newMessage'],
      [NotificationType.SUPER_LIKE, 'superLike'],
      [NotificationType.VERIFICATION_DECIDED, 'accountUpdates'],
    ])('%s is off when %s is off', async (type, field) => {
      prisma.notificationPreference.findUnique.mockResolvedValue({
        newMatch: true,
        newMessage: true,
        superLike: true,
        accountUpdates: true,
        [field]: false,
      } as never);
      await expect(service.deliver(job(type))).resolves.toBe(false);
      expect(expo.sendPushNotificationsAsync).not.toHaveBeenCalled();
    });

    it('a row with the toggle on still sends', async () => {
      prisma.notificationPreference.findUnique.mockResolvedValue({
        newMatch: true,
        newMessage: false,
        superLike: false,
        accountUpdates: false,
      } as never);
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(true);
    });
  });

  describe('new_match', () => {
    it('sends the localized match push with the deep link, badge and receipts job (NTF-5, NTF-10)', async () => {
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(true);
      expect(sentMessages()).toEqual([
        {
          to: IOS,
          title: "It's a match!",
          body: 'You and Minh liked each other.',
          sound: 'default',
          badge: 4,
          data: {
            type: NotificationType.NEW_MATCH,
            matchId: 'm1',
            conversationId: undefined,
            callId: undefined,
            verificationRequestId: undefined,
            url: 'heartflint://matches/m1',
          },
        },
      ]);
      expect(chats.unreadSummary).toHaveBeenCalledWith('r');
      expect(queue.named(NOTIFICATIONS_JOBS.receipts)).toEqual([
        expect.objectContaining({
          data: { tickets: [{ id: 'ticket-0', token: IOS }] },
          opts: { delay: NOTIFICATION_LIMITS.receiptsDelayMs },
        }),
      ]);
    });

    it('uses the recipient language (VI)', async () => {
      prisma.user.findMany.mockResolvedValue([
        { id: 'r', locale: 'vi', firstName: 'Lan' },
        { id: 'a', locale: 'en', firstName: 'Minh' },
      ] as never);
      await service.deliver(job(NotificationType.NEW_MATCH));
      expect(sentMessages()[0]).toMatchObject({
        title: 'Bạn có một match mới!',
        body: 'Bạn và Minh đã thích nhau.',
      });
    });

    it('android tokens get the matches channel; iOS gets none', async () => {
      prisma.pushToken.findMany.mockResolvedValue([
        { token: IOS, platform: DevicePlatform.IOS },
        { token: ANDROID, platform: DevicePlatform.ANDROID },
      ] as never);
      await service.deliver(job(NotificationType.NEW_MATCH));
      const [ios, android] = sentMessages();
      expect(ios).not.toHaveProperty('channelId');
      expect(android).toMatchObject({ to: ANDROID, channelId: 'matches' });
    });

    it('NTF-5: the badge is left out when the unread count fails', async () => {
      chats.unreadSummary.mockRejectedValue(new Error('db down'));
      await service.deliver(job(NotificationType.NEW_MATCH));
      expect(sentMessages()[0]!.badge).toBeUndefined();
    });
  });

  describe('match_expiring (MAT-65)', () => {
    const at = new Date('2026-03-16T09:00:00.000Z');
    const expiring = () => job(NotificationType.MATCH_EXPIRING, { matchId: 'm1', expiresAt: at.getTime() });

    it('sends while the match is due at the queued time and nobody wrote', async () => {
      prisma.match.findUnique.mockResolvedValue({ unmatchedAt: null, expiresAt: at } as never);
      await expect(service.deliver(expiring())).resolves.toBe(true);
      expect(prisma.conversation.findFirst).toHaveBeenCalledWith({
        where: { matchId: 'm1', lastMessageId: { not: null } },
        select: { id: true },
      });
      expect(sentMessages()[0]).toMatchObject({
        title: 'Your match is expiring',
        body: 'Say hi to Minh before your match ends.',
        data: { url: 'heartflint://matches/m1' },
      });
    });

    it('skips a reminder queued for an expiry time that was extended', async () => {
      prisma.match.findUnique.mockResolvedValue({
        unmatchedAt: null,
        expiresAt: new Date(at.getTime() + 86_400_000),
      } as never);
      await expect(service.deliver(expiring())).resolves.toBe(false);
    });

    it('skips once someone wrote', async () => {
      prisma.match.findUnique.mockResolvedValue({ unmatchedAt: null, expiresAt: at } as never);
      prisma.conversation.findFirst.mockResolvedValue({ id: 'c1' } as never);
      await expect(service.deliver(expiring())).resolves.toBe(false);
    });

    it('skips after unmatch', async () => {
      prisma.match.findUnique.mockResolvedValue({ unmatchedAt: new Date(), expiresAt: at } as never);
      await expect(service.deliver(expiring())).resolves.toBe(false);
    });
  });

  describe('new_message', () => {
    it('sends the sender name and preview, collapsing on the conversation (NTF-3)', async () => {
      prisma.pushToken.findMany.mockResolvedValue([
        { token: ANDROID, platform: DevicePlatform.ANDROID },
      ] as never);
      await expect(service.deliver(job(NotificationType.NEW_MESSAGE, { text: 'hi there' }))).resolves.toBe(
        true,
      );
      expect(sentMessages()[0]).toMatchObject({
        title: 'Minh',
        body: 'hi there',
        channelId: 'messages',
        collapseId: 'c1',
        data: { conversationId: 'c1', url: 'heartflint://chats/c1' },
      });
      expect(chats.isViewing).toHaveBeenCalledWith('r', 'c1');
    });

    it('a photo message reads "📷 Photo"', async () => {
      await service.deliver(job(NotificationType.NEW_MESSAGE, { text: null }));
      expect(sentMessages()[0]!.body).toBe('📷 Photo');
    });

    it('NTF-3: a second message inside the window collapses to "Sent 2 messages"; the window expires', async () => {
      useFixedClock();
      await service.deliver(job(NotificationType.NEW_MESSAGE, { text: 'one' }));
      await service.deliver(job(NotificationType.NEW_MESSAGE, { text: 'two' }));
      expect(sentMessages().map((m) => m.body)).toEqual(['one', 'Sent 2 messages']);
      const ttl = await redis.getClient().ttl(notificationKeys.messageBurst('r', 'c1'));
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(NOTIFICATION_LIMITS.messageCollapseWindowS);
    });

    it('NTF-3: Redis down counts the push as the first of its burst', async () => {
      jest.spyOn(redis, 'getClient').mockImplementation(() => {
        throw new Error('redis down');
      });
      await expect(service.deliver(job(NotificationType.NEW_MESSAGE, { text: 'hey' }))).resolves.toBe(true);
      expect(sentMessages()[0]!.body).toBe('hey');
    });

    it('NTF-2: no push while the recipient has the conversation open', async () => {
      chats.isViewing.mockResolvedValue(true);
      await expect(service.deliver(job(NotificationType.NEW_MESSAGE, { text: 'hi' }))).resolves.toBe(false);
    });

    it('no push into a closed conversation', async () => {
      prisma.conversation.findUnique.mockResolvedValue({ closedAt: new Date(), matchId: 'm1' } as never);
      await expect(service.deliver(job(NotificationType.NEW_MESSAGE, { text: 'hi' }))).resolves.toBe(false);
    });

    it('no push when the conversation is gone', async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);
      await expect(service.deliver(job(NotificationType.NEW_MESSAGE, { text: 'hi' }))).resolves.toBe(false);
    });

    it('no push after unmatch', async () => {
      prisma.match.findUnique.mockResolvedValue({ unmatchedAt: new Date() } as never);
      await expect(service.deliver(job(NotificationType.NEW_MESSAGE, { text: 'hi' }))).resolves.toBe(false);
    });
  });

  describe('calls', () => {
    it('CHA-116: a ringing call goes out high priority, 30 s ttl, time-sensitive, on the calls channel', async () => {
      prisma.pushToken.findMany.mockResolvedValue([
        { token: ANDROID, platform: DevicePlatform.ANDROID },
      ] as never);
      await expect(service.deliver(job(NotificationType.INCOMING_CALL))).resolves.toBe(true);
      expect(sentMessages()[0]).toMatchObject({
        title: 'Minh',
        body: 'Incoming video call',
        channelId: 'calls',
        priority: 'high',
        ttl: NOTIFICATION_LIMITS.incomingCallTtlS,
        interruptionLevel: 'time-sensitive',
        collapseId: 'k1',
        data: { callId: 'k1', url: 'heartflint://calls/k1' },
      });
    });

    it('CHA-116: nothing once the call stopped ringing', async () => {
      prisma.callSession.findUnique.mockResolvedValue({ status: CallStatus.ENDED } as never);
      await expect(service.deliver(job(NotificationType.INCOMING_CALL))).resolves.toBe(false);
    });

    it('CHA-117: a missed call opens the chat on the messages channel, not urgent', async () => {
      prisma.pushToken.findMany.mockResolvedValue([
        { token: ANDROID, platform: DevicePlatform.ANDROID },
      ] as never);
      await service.deliver(job(NotificationType.MISSED_CALL, { callId: 'k1' }));
      const message = sentMessages()[0]!;
      expect(message).toMatchObject({
        body: 'Missed video call',
        channelId: 'messages',
        data: { url: 'heartflint://chats/c1' },
      });
      expect(message).not.toHaveProperty('priority');
      expect(message).not.toHaveProperty('collapseId');
    });
  });

  describe('super_like (NTF-4, DIS-42)', () => {
    it('never carries the sender name and opens discovery', async () => {
      await expect(service.deliver(job(NotificationType.SUPER_LIKE))).resolves.toBe(true);
      expect(prisma.swipe.findUnique).toHaveBeenCalledWith({
        where: { swiperId_targetId: { swiperId: 'a', targetId: 'r' } },
        select: { action: true },
      });
      const message = sentMessages()[0]!;
      expect(message).toMatchObject({
        title: 'Someone super liked you!',
        body: 'Open Heart Flint to see.',
        data: { url: 'heartflint://discover' },
      });
      expect(JSON.stringify(message)).not.toContain('Minh');
    });

    it('DIS-50: a rewound super like sends nothing', async () => {
      prisma.swipe.findUnique.mockResolvedValue(null);
      await expect(service.deliver(job(NotificationType.SUPER_LIKE))).resolves.toBe(false);
    });
  });

  describe('verification_decided (NTF-27)', () => {
    const verification = () =>
      job(NotificationType.VERIFICATION_DECIDED, { actorId: 'r', verificationRequestId: 'v1' });

    beforeEach(() => {
      prisma.user.findMany.mockResolvedValue([{ id: 'r', locale: 'en', firstName: 'Lan' }] as never);
    });

    it('approved: tells the member, without a block check', async () => {
      await expect(service.deliver(verification())).resolves.toBe(true);
      expect(blocks.blockedAmong).not.toHaveBeenCalled();
      expect(sentMessages()[0]).toMatchObject({
        title: "You're verified!",
        data: { verificationRequestId: 'v1', url: 'heartflint://verification' },
      });
    });

    it('rejected: says so', async () => {
      prisma.verificationRequest.findUnique.mockResolvedValue({
        userId: 'r',
        status: VerificationStatus.REJECTED,
      } as never);
      await service.deliver(verification());
      expect(sentMessages()[0]).toMatchObject({ title: "We couldn't verify you" });
    });

    it('nothing while the request is still undecided', async () => {
      prisma.verificationRequest.findUnique.mockResolvedValue({
        userId: 'r',
        status: VerificationStatus.PENDING,
      } as never);
      await expect(service.deliver(verification())).resolves.toBe(false);
    });

    it('nothing for a request of another member, or a missing one', async () => {
      prisma.verificationRequest.findUnique.mockResolvedValueOnce({
        userId: 'x',
        status: VerificationStatus.APPROVED,
      } as never);
      await expect(service.deliver(verification())).resolves.toBe(false);
      prisma.verificationRequest.findUnique.mockResolvedValueOnce(null);
      await expect(service.deliver(verification())).resolves.toBe(false);
    });
  });

  describe('NTF-10: dead tokens', () => {
    beforeEach(() => {
      prisma.pushToken.findMany.mockResolvedValue([
        { token: IOS, platform: DevicePlatform.IOS },
        { token: ANDROID, platform: DevicePlatform.ANDROID },
      ] as never);
    });

    it('a DeviceNotRegistered ticket disables that token; the others still count as sent', async () => {
      useFixedClock();
      expo.sendPushNotificationsAsync.mockResolvedValue([
        { status: 'ok', id: 't1' },
        { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
      ]);
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(true);
      expect(prisma.pushToken.updateMany).toHaveBeenCalledWith({
        where: { token: { in: [ANDROID] }, disabledAt: null },
        data: { disabledAt: new Date() },
      });
      expect(queue.named(NOTIFICATIONS_JOBS.receipts)[0]!.data).toEqual({
        tickets: [{ id: 't1', token: IOS }],
      });
    });

    it('other ticket errors are logged, tokens kept, no receipts job when nothing was sent', async () => {
      expo.sendPushNotificationsAsync.mockResolvedValue([
        { status: 'error', message: 'too big', details: { error: 'MessageTooBig' } },
        { status: 'error', message: 'rate', details: { error: 'MessageRateExceeded' } },
      ]);
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).resolves.toBe(false);
      expect(prisma.pushToken.updateMany).not.toHaveBeenCalled();
      expect(queue.named(NOTIFICATIONS_JOBS.receipts)).toHaveLength(0);
    });

    it('a transport failure throws so BullMQ retries', async () => {
      expo.sendPushNotificationsAsync.mockRejectedValue(new Error('ECONNRESET'));
      await expect(service.deliver(job(NotificationType.NEW_MATCH))).rejects.toThrow('ECONNRESET');
    });

    it('receipts: DeviceNotRegistered disables the ticket token; other errors and ok receipts do not', async () => {
      expo.getPushNotificationReceiptsAsync.mockResolvedValue({
        t1: { status: 'ok' },
        t2: { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
        t3: { status: 'error', message: 'creds', details: { error: 'InvalidCredentials' } },
        unknown: { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
      });
      await service.checkReceipts({
        tickets: [
          { id: 't1', token: IOS },
          { id: 't2', token: ANDROID },
          { id: 't3', token: 'ExponentPushToken[other]' },
        ],
      });
      expect(expo.chunkPushNotificationReceiptIds).toHaveBeenCalledWith(['t1', 't2', 't3']);
      expect(prisma.pushToken.updateMany).toHaveBeenCalledTimes(1);
      expect(prisma.pushToken.updateMany.mock.calls[0]![0].where).toEqual({
        token: { in: [ANDROID] },
        disabledAt: null,
      });
    });

    it('disableTokens with an empty list writes nothing', async () => {
      await service.disableTokens([]);
      expect(prisma.pushToken.updateMany).not.toHaveBeenCalled();
    });
  });
});
