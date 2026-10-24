import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  ChatErrorCode,
  FileFeatureType,
  MessageKind,
  MessageStatus,
  PhotoModerationStatus,
} from '@repo/core';
import {
  buildConversation,
  buildConversationMember,
  buildMessage,
  createConfigFake,
  createEventsSpy,
  createPrismaMock,
  createPubSubFake,
  createRedisServiceFake,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import { PubSubService } from '@core/graphql/pubsub.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { FilesService } from '@modules/files';
import { BLOCK_CHECKER, ProfilesService } from '@modules/profiles';
import { CHAT_EVENTS, CHAT_TOPICS } from './chats.events';
import { ChatError } from './chats.errors';
import { ChatsService } from './chats.service';
import { OFFENSIVE_TEXT_CLASSIFIER } from './classifier/offensive-text.classifier';
import type { SendMessageInput } from './dtos/send-message.input';
import { ChatAccessService } from './services/chat-access.service';
import { ChatLimitsService } from './services/chat-limits.service';
import { ChatMediaService } from './services/chat-media.service';
import { ChatMessagesService } from './services/chat-messages.service';
import { ChatPresenceService, typingKey } from './services/chat-presence.service';
import { ChatRetentionService } from './services/chat-retention.service';
import { toChatMessage } from './utils/chats.util';
import { ConversationLifecycleService } from './services/conversation-lifecycle.service';
import { ChatRealtimeService } from './services/chat-realtime.service';
import { GifsService } from './services/gifs.service';
import { IcebreakersService } from './services/icebreakers.service';

const ME = '00000000-0000-4000-8000-000000000001';
const OTHER = '00000000-0000-4000-8000-000000000002';
const MINUTE = 60_000;

async function expectCode(promise: Promise<unknown>, code: ChatErrorCode) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ChatError);
  expect((error as ChatError).code).toBe(code);
  return error as ChatError;
}

describe('ChatsService', () => {
  let service: ChatsService;
  let chatAccess: ChatAccessService;
  let chatMessages: ChatMessagesService;
  let media: ChatMediaService;
  let presence: ChatPresenceService;
  let lifecycle: ConversationLifecycleService;
  let retention: ChatRetentionService;
  let prisma: PrismaMock;
  let redis: RedisService;
  let pubsub: ReturnType<typeof createPubSubFake>;
  let events: ReturnType<typeof createEventsSpy>;
  const limits = { consumeMessage: jest.fn(), checkSpam: jest.fn() };
  const files = {
    createPresignedUpload: jest.fn(),
    confirmUpload: jest.fn(),
    attach: jest.fn(),
    release: jest.fn(),
    getReadUrl: jest.fn(),
  };
  const profiles = { publicProfiles: jest.fn() };
  const blocks = { blockedAmong: jest.fn() };
  const classifier = { isRisky: jest.fn() };
  const gifs = { byId: jest.fn() };
  const icebreakers = { suggest: jest.fn() };

  const conversation = buildConversation();
  const me = buildConversationMember({ conversationId: conversation.id, userId: ME });
  const other = buildConversationMember({ conversationId: conversation.id, userId: OTHER });

  /** The CHA-29 checks pass: open conversation, active match, both members visible, not blocked. */
  function reachable(o: { lastMessageId?: string | null; other?: Partial<typeof other> } = {}) {
    prisma.conversation.findUnique.mockResolvedValue({
      ...conversation,
      lastMessageId: o.lastMessageId ?? null,
      members: [me, { ...other, ...o.other }],
    } as never);
    prisma.match.findUnique.mockResolvedValue({ unmatchedAt: null } as never);
    prisma.user.count.mockResolvedValue(2);
  }

  /** `message.create` echoes its data into a stored row. */
  function storesMessages() {
    prisma.message.create.mockImplementation((async ({ data }: { data: Record<string, unknown> }) =>
      buildMessage({ ...(data as object), createdAt: new Date() })) as never);
    prisma.conversation.updateMany.mockResolvedValue({ count: 1 } as never);
  }

  const send = (o: Partial<SendMessageInput> = {}) =>
    chatMessages.sendMessage(ME, {
      conversationId: conversation.id,
      clientMessageId: 'c-1',
      text: 'hello',
      ...o,
    } as SendMessageInput);

  beforeEach(async () => {
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store per host:port; start each test empty.
    await redis.getClient().flushall();
    pubsub = createPubSubFake();
    events = createEventsSpy();
    blocks.blockedAmong.mockResolvedValue(new Set());
    classifier.isRisky.mockResolvedValue(false);
    profiles.publicProfiles.mockResolvedValue(new Map());
    limits.consumeMessage.mockResolvedValue(undefined);
    limits.checkSpam.mockResolvedValue(undefined);
    files.attach.mockResolvedValue(true);
    const module = await createTestingModule(
      [
        ChatsService,
        ChatAccessService,
        ChatMessagesService,
        ChatMediaService,
        ChatPresenceService,
        ConversationLifecycleService,
        ChatRetentionService,
        ChatRealtimeService,
      ],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: PubSubService, useValue: pubsub },
        { token: EventEmitter2, useValue: events },
        { token: ConfigService, useValue: createConfigFake() },
        { token: FilesService, useValue: files },
        { token: ProfilesService, useValue: profiles },
        { token: ChatLimitsService, useValue: limits },
        { token: GifsService, useValue: gifs },
        { token: IcebreakersService, useValue: icebreakers },
        { token: BLOCK_CHECKER, useValue: blocks },
        { token: OFFENSIVE_TEXT_CLASSIFIER, useValue: classifier },
      ],
    );
    service = module.get(ChatsService);
    chatAccess = module.get(ChatAccessService);
    chatMessages = module.get(ChatMessagesService);
    media = module.get(ChatMediaService);
    presence = module.get(ChatPresenceService);
    lifecycle = module.get(ConversationLifecycleService);
    retention = module.get(ChatRetentionService);
  });

  afterEach(useRealClock);

  describe('access (CHA-29)', () => {
    it('returns both members of a reachable conversation', async () => {
      reachable({ lastMessageId: 'm-1' });
      await expect(chatAccess.access(ME, conversation.id)).resolves.toMatchObject({
        conversationId: conversation.id,
        matchId: conversation.matchId,
        me: { userId: ME },
        other: { userId: OTHER },
        lastMessageId: 'm-1',
      });
    });

    it.each([
      ['does not exist', () => prisma.conversation.findUnique.mockResolvedValue(null)],
      [
        'is closed',
        () =>
          prisma.conversation.findUnique.mockResolvedValue({
            ...conversation,
            closedAt: TEST_NOW,
            members: [me, other],
          } as never),
      ],
      [
        'is not the caller’s',
        () =>
          prisma.conversation.findUnique.mockResolvedValue({
            ...conversation,
            members: [other, { ...other, userId: 'x' }],
          } as never),
      ],
      ['has a missing match', () => prisma.match.findUnique.mockResolvedValue(null)],
      [
        'has an unmatched match (CHA-24)',
        () => prisma.match.findUnique.mockResolvedValue({ unmatchedAt: TEST_NOW } as never),
      ],
      ['has a suspended or deleted member (CHA-28)', () => prisma.user.count.mockResolvedValue(1)],
      ['is a blocked pair (CHA-25)', () => blocks.blockedAmong.mockResolvedValue(new Set([OTHER]))],
    ])('NOT_FOUND when the conversation %s', async (_label, arrange) => {
      reachable();
      arrange();
      await expectCode(chatAccess.access(ME, conversation.id), ChatErrorCode.NOT_FOUND);
      expect(await chatAccess.canAccess(ME, conversation.id)).toBe(false);
    });

    it('canAccess is true for a reachable conversation', async () => {
      reachable();
      expect(await chatAccess.canAccess(ME, conversation.id)).toBe(true);
    });

    it('CHA-29: sending into a blocked conversation is NOT_FOUND and stores nothing', async () => {
      reachable();
      blocks.blockedAmong.mockResolvedValue(new Set([OTHER]));
      await expectCode(send(), ChatErrorCode.NOT_FOUND);
      expect(prisma.message.create).not.toHaveBeenCalled();
      expect(limits.consumeMessage).not.toHaveBeenCalled();
    });
  });

  describe('sendMessage', () => {
    beforeEach(() => {
      reachable();
      storesMessages();
      prisma.message.findUnique.mockResolvedValue(null);
    });

    it('CHA-6: stores the trimmed text and delivers it to both members', async () => {
      const message = await send({ text: '  hi there  ' });
      expect(message).toMatchObject({
        text: 'hi there',
        kind: MessageKind.TEXT,
        mine: true,
        status: MessageStatus.SENT,
      });
      expect(prisma.message.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          text: 'hi there',
          senderId: ME,
          conversationId: conversation.id,
          clientMessageId: 'c-1',
        }),
      });
      expect(prisma.conversation.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ lastMessageId: message.id }) }),
      );
      expect(
        pubsub.on(CHAT_TOPICS.messageAdded).map((p) => (p.payload as { recipientId: string }).recipientId),
      ).toEqual([ME, OTHER]);
      const [sent] = events.named(CHAT_EVENTS.messageSent);
      expect(sent?.payload).toMatchObject({
        senderId: ME,
        recipientId: OTHER,
        first: true,
        text: 'hi there',
      });
    });

    it('MAT-21 / NTF-2: the push preview is cut to 80 characters and `first` is false after the first message', async () => {
      reachable({ lastMessageId: 'm-0' });
      await send({ text: 'a'.repeat(200) });
      const [sent] = events.named(CHAT_EVENTS.messageSent);
      expect(sent?.payload).toMatchObject({ first: false, text: 'a'.repeat(80) });
    });

    it.each(['', '   ', '\n\t'])('CHA-6: rejects an empty text %j with MESSAGE_EMPTY', async (text) => {
      await expectCode(send({ text }), ChatErrorCode.MESSAGE_EMPTY);
      expect(limits.consumeMessage).not.toHaveBeenCalled();
    });

    it('CHA-6: accepts exactly 1000 characters, counted as code points', async () => {
      await expect(send({ text: '😀'.repeat(1000) })).resolves.toMatchObject({ kind: MessageKind.TEXT });
    });

    it('CHA-6: rejects 1001 characters with MESSAGE_TOO_LONG', async () => {
      await expectCode(send({ text: 'a'.repeat(1001) }), ChatErrorCode.MESSAGE_TOO_LONG);
      expect(prisma.message.create).not.toHaveBeenCalled();
    });

    it('CHA-5: two content fields in one message are refused', async () => {
      await expectCode(send({ text: 'hi', gifId: 'g1' }), ChatErrorCode.PHOTO_UNSUPPORTED);
      await expectCode(
        send({ text: 'hi', voiceUploadId: 'v1', voiceDurationMs: 2000 }),
        ChatErrorCode.VOICE_INVALID,
      );
    });

    describe('idempotency (CHA-9)', () => {
      it('returns the stored message for a repeated clientMessageId without storing or counting again', async () => {
        const stored = buildMessage({
          conversationId: conversation.id,
          senderId: ME,
          clientMessageId: 'c-1',
          text: 'first',
        });
        prisma.message.findUnique.mockResolvedValue(stored);
        await expect(send({ text: 'different' })).resolves.toMatchObject({ id: stored.id, text: 'first' });
        expect(prisma.message.findUnique).toHaveBeenCalledWith({
          where: { senderId_clientMessageId: { senderId: ME, clientMessageId: 'c-1' } },
        });
        expect(prisma.message.create).not.toHaveBeenCalled();
        expect(limits.consumeMessage).not.toHaveBeenCalled();
        expect(events.emitted).toHaveLength(0);
      });

      it('reusing a clientMessageId in another conversation is NOT_FOUND', async () => {
        prisma.message.findUnique.mockResolvedValue(buildMessage({ senderId: ME, clientMessageId: 'c-1' }));
        await expectCode(send(), ChatErrorCode.NOT_FOUND);
      });

      it('a concurrent retry that lost the insert returns the winner', async () => {
        const winner = buildMessage({
          conversationId: conversation.id,
          senderId: ME,
          clientMessageId: 'c-1',
        });
        prisma.message.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(winner);
        prisma.message.create.mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }));
        await expect(send()).resolves.toMatchObject({ id: winner.id });
        expect(pubsub.published).toHaveLength(0);
      });

      it('rethrows the unique violation when no winner can be found', async () => {
        const error = Object.assign(new Error('unique'), { code: 'P2002' });
        prisma.message.create.mockRejectedValue(error);
        await expect(send()).rejects.toBe(error);
      });

      it('rethrows any other database error', async () => {
        const error = new Error('db down');
        prisma.message.create.mockRejectedValue(error);
        await expect(send()).rejects.toBe(error);
        expect(prisma.message.findUnique).toHaveBeenCalledTimes(1);
      });
    });

    describe('rate limits and spam (CHA-30..32)', () => {
      it('CHA-30: consumes one slot per message before storing it', async () => {
        await send();
        expect(limits.consumeMessage).toHaveBeenCalledWith(ME, conversation.id, MessageKind.TEXT);
        expect(limits.consumeMessage.mock.invocationCallOrder[0]).toBeLessThan(
          prisma.message.create.mock.invocationCallOrder[0]!,
        );
      });

      it('CHA-30: RATE_LIMITED stores nothing', async () => {
        limits.consumeMessage.mockRejectedValue(
          new ChatError(ChatErrorCode.RATE_LIMITED, { retryAfterSeconds: 42 }),
        );
        const error = await expectCode(send(), ChatErrorCode.RATE_LIMITED);
        expect(error.getResponse()).toMatchObject({ retryAfterSeconds: 42 });
        expect(prisma.message.create).not.toHaveBeenCalled();
      });

      it('CHA-32: checks text messages for spam with the trimmed text', async () => {
        await send({ text: ' Hey ' });
        expect(limits.checkSpam).toHaveBeenCalledWith(ME, conversation.id, 'Hey');
      });

      it('CHA-32: a held spam send stores nothing', async () => {
        limits.checkSpam.mockRejectedValue(
          new ChatError(ChatErrorCode.RATE_LIMITED, { retryAfterSeconds: 600 }),
        );
        await expectCode(send(), ChatErrorCode.RATE_LIMITED);
        expect(prisma.message.create).not.toHaveBeenCalled();
      });

      it('CHA-32: non-text messages skip the spam check', async () => {
        gifs.byId.mockResolvedValue({
          provider: 'stub',
          id: 'g1',
          url: 'u',
          stillUrl: 's',
          width: 10,
          height: 20,
        });
        await send({ text: undefined, gifId: 'g1' });
        expect(limits.checkSpam).not.toHaveBeenCalled();
      });
    });

    describe('Are you sure? (CHA-60..65)', () => {
      it('CHA-60: a risky text without confirmation is CONFIRM_REQUIRED and uses no slot', async () => {
        classifier.isRisky.mockResolvedValue(true);
        await expectCode(send({ text: 'risky' }), ChatErrorCode.CONFIRM_REQUIRED);
        expect(limits.consumeMessage).not.toHaveBeenCalled();
        expect(prisma.message.create).not.toHaveBeenCalled();
      });

      it('CHA-64, CHA-65: a confirmed risky text is delivered and announced as sentAnyway (ids only)', async () => {
        classifier.isRisky.mockResolvedValue(true);
        const message = await send({ text: 'risky', confirmed: true });
        expect(events.named(CHAT_EVENTS.sentAnyway)[0]?.payload).toEqual({
          userId: ME,
          conversationId: conversation.id,
          messageId: message.id,
        });
        expect(events.named(CHAT_EVENTS.messageSent)).toHaveLength(1);
      });

      it('CHA-64: confirmed on a harmless text changes nothing', async () => {
        await send({ confirmed: true });
        expect(events.named(CHAT_EVENTS.sentAnyway)).toHaveLength(0);
      });
    });

    describe('GIF (CHA-73)', () => {
      it('stores the provider data looked up again by id', async () => {
        gifs.byId.mockResolvedValue({
          provider: 'giphy',
          id: 'g1',
          url: 'https://g/a.gif',
          stillUrl: 'https://g/s.gif',
          width: 100,
          height: 50,
        });
        const message = await send({ text: undefined, gifId: 'g1' });
        expect(prisma.message.create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            kind: MessageKind.GIF,
            gifProvider: 'giphy',
            gifId: 'g1',
            gifUrl: 'https://g/a.gif',
            text: null,
          }),
        });
        expect(message.gif).toMatchObject({ id: 'g1', width: 100, height: 50 });
      });

      it('an unknown or refused GIF is GIF_UNAVAILABLE and uses no slot', async () => {
        gifs.byId.mockResolvedValue(null);
        await expectCode(send({ text: undefined, gifId: 'g1' }), ChatErrorCode.GIF_UNAVAILABLE);
        expect(limits.consumeMessage).not.toHaveBeenCalled();
      });
    });

    describe('photo (CHA-7, CHA-8)', () => {
      const photoFile = {
        id: 'f-1',
        key: 'chat/p.jpg',
        bucket: 'private',
        featureType: FileFeatureType.CHAT_PHOTO,
        contentType: 'image/jpeg',
      };

      it('CHA-8: stores the photo pending, shows it to the sender as sending and asks moderation to screen it', async () => {
        files.confirmUpload.mockResolvedValue(photoFile);
        const message = await send({ text: undefined, photoUploadId: 'f-1' });
        expect(files.confirmUpload).toHaveBeenCalledWith('f-1', ME);
        expect(files.attach).toHaveBeenCalledWith('f-1', ME, prisma);
        expect(message.status).toBe(MessageStatus.SENDING);
        expect(limits.consumeMessage).toHaveBeenCalledWith(ME, conversation.id, MessageKind.PHOTO);
        expect(events.named(CHAT_EVENTS.photoPending)[0]?.payload).toEqual({
          messageId: message.id,
          senderId: ME,
          storageKey: 'chat/p.jpg',
          bucket: 'private',
        });
        // Not visible to the recipient yet: no delivery, no list bump.
        expect(pubsub.published).toHaveLength(0);
        expect(events.named(CHAT_EVENTS.messageSent)).toHaveLength(0);
        expect(prisma.conversation.updateMany).not.toHaveBeenCalled();
      });

      it.each([
        [
          'an upload that cannot be confirmed',
          () => files.confirmUpload.mockRejectedValue(new Error('missing')),
        ],
        [
          'an upload of another feature',
          () =>
            files.confirmUpload.mockResolvedValue({ ...photoFile, featureType: FileFeatureType.CHAT_VOICE }),
        ],
        [
          'an upload of another type',
          () => files.confirmUpload.mockResolvedValue({ ...photoFile, contentType: 'image/gif' }),
        ],
        [
          'an upload already attached',
          () => (files.confirmUpload.mockResolvedValue(photoFile), files.attach.mockResolvedValue(false)),
        ],
      ])('PHOTO_UNSUPPORTED for %s', async (_label, arrange) => {
        arrange();
        await expectCode(send({ text: undefined, photoUploadId: 'f-1' }), ChatErrorCode.PHOTO_UNSUPPORTED);
        expect(prisma.message.create).not.toHaveBeenCalled();
      });
    });

    describe('voice note (CHA-80..84)', () => {
      const voiceFile = {
        id: 'v-1',
        key: 'chat/v.m4a',
        bucket: 'private',
        featureType: FileFeatureType.CHAT_VOICE,
        contentType: 'audio/mp4',
      };
      const voice = (o: Partial<SendMessageInput> = {}) =>
        send({ text: undefined, voiceUploadId: 'v-1', voiceDurationMs: 3000, ...o });

      it('CHA-82, CHA-83: stores the note with a clamped 48-sample waveform and delivers it at once (CHA-84)', async () => {
        files.confirmUpload.mockResolvedValue(voiceFile);
        const samples = [-5, 50.4, 150, ...Array.from({ length: 60 }, () => 10)];
        const message = await voice({ voiceWaveform: samples });
        const data = (prisma.message.create.mock.calls[0]![0] as { data: { voiceWaveform: number[] } }).data;
        expect(data.voiceWaveform).toHaveLength(48);
        expect(data.voiceWaveform.slice(0, 3)).toEqual([0, 50, 100]);
        expect(message).toMatchObject({
          kind: MessageKind.VOICE,
          voiceDurationMs: 3000,
          status: MessageStatus.SENT,
        });
        expect(limits.consumeMessage).toHaveBeenCalledWith(ME, conversation.id, MessageKind.VOICE);
        expect(pubsub.on(CHAT_TOPICS.messageAdded)).toHaveLength(2);
      });

      it.each([0, 499, 61_001])('CHA-80: a duration of %i ms is VOICE_INVALID', async (voiceDurationMs) => {
        await expectCode(voice({ voiceDurationMs }), ChatErrorCode.VOICE_INVALID);
        expect(limits.consumeMessage).not.toHaveBeenCalled();
      });

      it.each([500, 61_000])('CHA-80: accepts the tolerance edge %i ms', async (voiceDurationMs) => {
        files.confirmUpload.mockResolvedValue(voiceFile);
        await expect(voice({ voiceDurationMs })).resolves.toMatchObject({ voiceDurationMs });
      });

      it.each([
        [
          'an upload that cannot be confirmed',
          () => files.confirmUpload.mockRejectedValue(new Error('missing')),
        ],
        [
          'a photo upload',
          () =>
            files.confirmUpload.mockResolvedValue({ ...voiceFile, featureType: FileFeatureType.CHAT_PHOTO }),
        ],
        [
          'an unaccepted type',
          () => files.confirmUpload.mockResolvedValue({ ...voiceFile, contentType: 'audio/ogg' }),
        ],
        [
          'an upload already attached',
          () => (files.confirmUpload.mockResolvedValue(voiceFile), files.attach.mockResolvedValue(false)),
        ],
      ])('CHA-82: VOICE_INVALID for %s', async (_label, arrange) => {
        arrange();
        await expectCode(voice(), ChatErrorCode.VOICE_INVALID);
      });
    });
  });

  describe('media uploads (CHA-7, CHA-81, CHA-82)', () => {
    const upload = { file: { id: 'f-1' }, uploadUrl: 'https://s3/put', expiresAt: TEST_NOW };

    it('CHA-7: a private presigned PUT for a chat photo', async () => {
      files.createPresignedUpload.mockResolvedValue(upload);
      await expect(
        media.createPhotoUpload(ME, { contentType: 'image/heic', sizeBytes: 1000 }),
      ).resolves.toEqual({
        uploadId: 'f-1',
        uploadUrl: 'https://s3/put',
        expiresAt: TEST_NOW,
      });
      expect(files.createPresignedUpload).toHaveBeenCalledWith(
        {
          filename: 'chat.heic',
          contentType: 'image/heic',
          fileSize: 1000,
          featureType: FileFeatureType.CHAT_PHOTO,
          isPublic: false,
        },
        ME,
      );
    });

    it.each([
      ['image/gif', 1000],
      ['image/jpeg', 10 * 1024 * 1024 + 1],
    ])('CHA-7: %s of %i bytes is PHOTO_UNSUPPORTED', async (contentType, sizeBytes) => {
      await expectCode(
        media.createPhotoUpload(ME, { contentType, sizeBytes }),
        ChatErrorCode.PHOTO_UNSUPPORTED,
      );
      expect(files.createPresignedUpload).not.toHaveBeenCalled();
    });

    it('CHA-82: a private presigned PUT for a voice note', async () => {
      files.createPresignedUpload.mockResolvedValue(upload);
      await media.createVoiceUpload(ME, { contentType: 'audio/webm', sizeBytes: 1000 });
      expect(files.createPresignedUpload).toHaveBeenCalledWith(
        expect.objectContaining({
          filename: 'voice.webm',
          featureType: FileFeatureType.CHAT_VOICE,
          isPublic: false,
        }),
        ME,
      );
    });

    it.each([
      ['audio/ogg', 1000],
      ['audio/mp4', 2 * 1024 * 1024 + 1],
    ])('CHA-81: %s of %i bytes is VOICE_INVALID', async (contentType, sizeBytes) => {
      await expectCode(media.createVoiceUpload(ME, { contentType, sizeBytes }), ChatErrorCode.VOICE_INVALID);
    });

    it('CHA-82: signed read URLs only for messages that carry a file', async () => {
      files.getReadUrl.mockResolvedValue('https://s3/get');
      expect(await media.photoUrl({ photoKey: 'k', photoBucket: 'b' })).toBe('https://s3/get');
      expect(files.getReadUrl).toHaveBeenCalledWith('k', 'b', false, 300);
      expect(await media.voiceUrl({ voiceKey: 'v', voiceBucket: 'b' })).toBe('https://s3/get');
      expect(await media.photoUrl({ photoKey: null, photoBucket: null })).toBeNull();
      expect(await media.voiceUrl({ voiceKey: null, voiceBucket: 'b' })).toBeNull();
    });
  });

  describe('resolvePhoto (CHA-8)', () => {
    const pending = buildMessage({
      conversationId: conversation.id,
      senderId: ME,
      kind: MessageKind.PHOTO,
      text: null,
      photoStatus: PhotoModerationStatus.PENDING,
      photoFileId: 'f-1',
      photoKey: 'k',
      photoBucket: 'b',
    });

    beforeEach(() => {
      prisma.message.findUnique.mockResolvedValue(pending);
      prisma.message.update.mockImplementation((async ({ data }: { data: object }) => ({
        ...pending,
        ...data,
      })) as never);
    });

    it('an approved photo is delivered and moves the conversation up', async () => {
      prisma.conversationMember.findMany.mockResolvedValue([me, other]);
      prisma.conversation.findUnique.mockResolvedValue(conversation);
      await service.resolvePhoto(pending.id, true);
      expect(prisma.message.update).toHaveBeenCalledWith({
        where: { id: pending.id },
        data: { photoStatus: PhotoModerationStatus.APPROVED },
      });
      expect(prisma.conversation.updateMany).toHaveBeenCalled();
      expect(pubsub.on(CHAT_TOPICS.messageAdded)).toHaveLength(2);
      expect(events.named(CHAT_EVENTS.messageSent)[0]?.payload).toMatchObject({ recipientId: OTHER });
    });

    it('an approved photo in a conversation closed meanwhile is not delivered', async () => {
      prisma.conversationMember.findMany.mockResolvedValue([me, other]);
      prisma.conversation.findUnique.mockResolvedValue({ ...conversation, closedAt: TEST_NOW });
      await service.resolvePhoto(pending.id, true);
      expect(pubsub.published).toHaveLength(0);
    });

    it('a rejected photo is removed and its file released', async () => {
      await service.resolvePhoto(pending.id, false);
      expect(prisma.message.update).toHaveBeenCalledWith({
        where: { id: pending.id },
        data: { photoStatus: PhotoModerationStatus.REJECTED, deletedAt: expect.any(Date) },
      });
      expect(files.release).toHaveBeenCalledWith('f-1', prisma);
      expect(pubsub.published).toHaveLength(0);
    });

    it('CHA-91: a photo unsent while pending keeps its file and is never delivered', async () => {
      prisma.message.findUnique.mockResolvedValue({ ...pending, unsentAt: TEST_NOW });
      await service.resolvePhoto(pending.id, true);
      expect(prisma.message.update).toHaveBeenCalledWith({
        where: { id: pending.id },
        data: { photoStatus: PhotoModerationStatus.APPROVED },
      });
      expect(files.release).not.toHaveBeenCalled();
      expect(pubsub.published).toHaveLength(0);
    });

    it('ignores a message that is not pending', async () => {
      prisma.message.findUnique.mockResolvedValue({
        ...pending,
        photoStatus: PhotoModerationStatus.APPROVED,
      });
      await service.resolvePhoto(pending.id, false);
      expect(prisma.message.update).not.toHaveBeenCalled();
    });
  });

  describe('unsendMessage (CHA-90..93)', () => {
    let clock: ReturnType<typeof useFixedClock>;
    const own = buildMessage({
      conversationId: conversation.id,
      senderId: ME,
      text: 'oops',
      createdAt: TEST_NOW,
    });

    beforeEach(() => {
      clock = useFixedClock();
      reachable();
      prisma.message.findFirst.mockResolvedValue(own);
      prisma.message.update.mockImplementation((async ({ data }: { data: object }) => ({
        ...own,
        ...data,
      })) as never);
    });

    it('CHA-90, CHA-91: within 15 minutes the message becomes a placeholder for both members (CHA-92)', async () => {
      clock.advance(15 * MINUTE);
      const message = await chatMessages.unsendMessage(ME, own.id);
      expect(prisma.message.findFirst).toHaveBeenCalledWith({
        where: { id: own.id, senderId: ME, deletedAt: null },
      });
      expect(message).toMatchObject({ text: null, kind: MessageKind.TEXT, unsendableUntil: null });
      expect(message.unsentAt).toBeInstanceOf(Date);
      expect(
        pubsub.on(CHAT_TOPICS.messageUnsent).map((p) => (p.payload as { recipientId: string }).recipientId),
      ).toEqual([ME, OTHER]);
    });

    it('CHA-90: after 15 minutes it is UNSEND_EXPIRED', async () => {
      clock.advance(15 * MINUTE + 1);
      await expectCode(chatMessages.unsendMessage(ME, own.id), ChatErrorCode.UNSEND_EXPIRED);
      expect(prisma.message.update).not.toHaveBeenCalled();
    });

    it('CHA-90: someone else’s or an unknown message is NOT_FOUND', async () => {
      prisma.message.findFirst.mockResolvedValue(null);
      await expectCode(chatMessages.unsendMessage(ME, 'x'), ChatErrorCode.NOT_FOUND);
    });

    it('CHA-90: a message in an unreachable conversation is NOT_FOUND', async () => {
      blocks.blockedAmong.mockResolvedValue(new Set([OTHER]));
      await expectCode(chatMessages.unsendMessage(ME, own.id), ChatErrorCode.NOT_FOUND);
    });

    it('CHA-114: a call log entry is never unsendable', async () => {
      prisma.message.findFirst.mockResolvedValue({ ...own, kind: MessageKind.CALL });
      await expectCode(chatMessages.unsendMessage(ME, own.id), ChatErrorCode.NOT_FOUND);
    });

    it('CHA-90: unsending twice returns the same result without a second update or event', async () => {
      prisma.message.findFirst.mockResolvedValue({ ...own, unsentAt: TEST_NOW });
      clock.advance(60 * MINUTE);
      await expect(chatMessages.unsendMessage(ME, own.id)).resolves.toMatchObject({
        text: null,
        unsentAt: TEST_NOW,
      });
      expect(prisma.message.update).not.toHaveBeenCalled();
      expect(pubsub.published).toHaveLength(0);
    });

    it('CHA-91: a photo still in screening only reaches the sender’s devices', async () => {
      prisma.message.findFirst.mockResolvedValue({
        ...own,
        kind: MessageKind.PHOTO,
        photoStatus: PhotoModerationStatus.PENDING,
      });
      await chatMessages.unsendMessage(ME, own.id);
      expect(
        pubsub.on(CHAT_TOPICS.messageUnsent).map((p) => (p.payload as { recipientId: string }).recipientId),
      ).toEqual([ME]);
    });
  });

  describe('markRead (CHA-17)', () => {
    beforeEach(() => {
      reachable();
      prisma.message.findFirst.mockResolvedValue({ id: 'm-5' } as never);
    });

    it('moves the read position forward and tells both members', async () => {
      prisma.conversationMember.updateMany.mockResolvedValue({ count: 1 });
      const receipt = await presence.markRead(ME, conversation.id, 'm-5');
      expect(prisma.conversationMember.updateMany).toHaveBeenCalledWith({
        where: {
          conversationId: conversation.id,
          userId: ME,
          OR: [{ lastReadMessageId: null }, { lastReadMessageId: { lt: 'm-5' } }],
        },
        data: { lastReadMessageId: 'm-5', lastReadAt: expect.any(Date) },
      });
      expect(receipt).toMatchObject({
        conversationId: conversation.id,
        userId: ME,
        lastReadMessageId: 'm-5',
      });
      expect(pubsub.on(CHAT_TOPICS.read)).toHaveLength(2);
    });

    it('never moves back: an older id returns the stored position and publishes nothing', async () => {
      prisma.conversationMember.updateMany.mockResolvedValue({ count: 0 });
      prisma.conversationMember.findUniqueOrThrow.mockResolvedValue({
        ...me,
        lastReadMessageId: 'm-9',
        lastReadAt: TEST_NOW,
      });
      await expect(presence.markRead(ME, conversation.id, 'm-5')).resolves.toMatchObject({
        lastReadMessageId: 'm-9',
      });
      expect(pubsub.published).toHaveLength(0);
    });

    it('a message outside the conversation, or not visible to the reader, is NOT_FOUND', async () => {
      prisma.message.findFirst.mockResolvedValue(null);
      await expectCode(presence.markRead(ME, conversation.id, 'm-x'), ChatErrorCode.NOT_FOUND);
      expect(prisma.conversationMember.updateMany).not.toHaveBeenCalled();
    });

    it('CHA-29: a closed conversation is NOT_FOUND', async () => {
      prisma.conversation.findUnique.mockResolvedValue(null);
      await expectCode(presence.markRead(ME, conversation.id, 'm-5'), ChatErrorCode.NOT_FOUND);
    });
  });

  describe('setTyping (CHA-19)', () => {
    beforeEach(() => reachable());

    it('stores an ephemeral key that expires after 5 s and tells the other member', async () => {
      expect(await presence.setTyping(ME, conversation.id, true)).toBe(true);
      const key = typingKey(conversation.id, ME);
      expect(await redis.getClient().ttl(key)).toBe(5);
      expect(pubsub.on(CHAT_TOPICS.typing).map((p) => p.payload)).toEqual([
        { recipientId: OTHER, conversationId: conversation.id, userId: ME, isTyping: true },
      ]);
    });

    it('clears the key when typing stops', async () => {
      await presence.setTyping(ME, conversation.id, true);
      await presence.setTyping(ME, conversation.id, false);
      expect(await redis.exists(typingKey(conversation.id, ME))).toBe(false);
      expect(pubsub.on(CHAT_TOPICS.typing).at(-1)?.payload).toMatchObject({ isTyping: false });
    });

    it('is not sent to a blocked pair (NOT_FOUND)', async () => {
      blocks.blockedAmong.mockResolvedValue(new Set([OTHER]));
      await expectCode(presence.setTyping(ME, conversation.id, true), ChatErrorCode.NOT_FOUND);
      expect(pubsub.published).toHaveLength(0);
    });
  });

  describe('viewing presence (CHA-16, NTF-2)', () => {
    it('marks and clears the viewing key with a 60 s TTL', async () => {
      await presence.markViewing(ME, conversation.id, true);
      expect(await service.isViewing(ME, conversation.id)).toBe(true);
      expect(await redis.getClient().ttl(`chats:viewing:${ME}:${conversation.id}`)).toBe(60);
      await presence.markViewing(ME, conversation.id, false);
      expect(await service.isViewing(ME, conversation.id)).toBe(false);
    });

    it('reads as not viewing when Redis fails', async () => {
      jest.spyOn(redis, 'exists').mockRejectedValue(new Error('down'));
      jest.spyOn(redis, 'set').mockRejectedValue(new Error('down'));
      await expect(presence.markViewing(ME, conversation.id, true)).resolves.toBeUndefined();
      expect(await service.isViewing(ME, conversation.id)).toBe(false);
    });
  });

  describe('addCallLog (CHA-114)', () => {
    const call = {
      id: 'call-1',
      conversationId: conversation.id,
      callerId: ME,
      calleeId: OTHER,
      status: 'ENDED',
      durationS: 754,
    };

    it('adds one CALL message from the caller, moves the conversation up and reaches both members', async () => {
      storesMessages();
      await chatMessages.addCallLog(call);
      expect(prisma.message.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          kind: MessageKind.CALL,
          senderId: ME,
          callId: 'call-1',
          callStatus: 'ENDED',
          callDurationS: 754,
          clientMessageId: 'call:call-1',
        }),
      });
      expect(prisma.conversation.updateMany).toHaveBeenCalled();
      expect(pubsub.on(CHAT_TOPICS.messageAdded)).toHaveLength(2);
      // Not counted (CHA-30) and not announced as a chat message.
      expect(limits.consumeMessage).not.toHaveBeenCalled();
      expect(events.emitted).toHaveLength(0);
    });

    it('is idempotent on the call id', async () => {
      prisma.message.create.mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }));
      await expect(chatMessages.addCallLog(call)).resolves.toBeUndefined();
      expect(pubsub.published).toHaveLength(0);
    });

    it('rethrows other errors', async () => {
      prisma.message.create.mockRejectedValue(new Error('db down'));
      await expect(chatMessages.addCallLog(call)).rejects.toThrow('db down');
    });
  });

  describe('match lifecycle (CHA-1, CHA-24, MAT-21)', () => {
    it('CHA-1: opens one conversation per match with both members, idempotently', async () => {
      prisma.conversation.upsert.mockResolvedValue({ id: 'conv-1' } as never);
      await lifecycle.onMatchCreated({ matchId: 'match-1', userLowId: ME, userHighId: OTHER } as never);
      expect(prisma.conversation.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { matchId: 'match-1' }, update: {} }),
      );
      expect(prisma.conversationMember.createMany).toHaveBeenCalledWith({
        data: [
          { conversationId: 'conv-1', userId: ME },
          { conversationId: 'conv-1', userId: OTHER },
        ],
        skipDuplicates: true,
      });
    });

    it('CHA-24: an unmatch closes the conversation', async () => {
      await lifecycle.onMatchUnmatched({ matchId: 'match-1' } as never);
      expect(prisma.conversation.updateMany).toHaveBeenCalledWith({
        where: { matchId: 'match-1', closedAt: null },
        data: { closedAt: expect.any(Date) },
      });
    });

    it('MAT-21: conversationForMatch is null for a closed conversation and opens one on demand', async () => {
      prisma.conversation.findFirst.mockResolvedValueOnce({ id: 'conv-1', closedAt: TEST_NOW } as never);
      expect(await lifecycle.conversationForMatch(ME, 'match-1')).toBeNull();

      prisma.conversation.findFirst.mockResolvedValueOnce(null);
      prisma.match.findFirst.mockResolvedValueOnce({ userLowId: ME, userHighId: OTHER } as never);
      prisma.conversation.upsert.mockResolvedValue({ id: 'conv-2' } as never);
      expect(await lifecycle.conversationForMatch(ME, 'match-1')).toBe('conv-2');

      prisma.conversation.findFirst.mockResolvedValueOnce(null);
      prisma.match.findFirst.mockResolvedValueOnce(null);
      expect(await lifecycle.conversationForMatch(ME, 'match-x')).toBeNull();
    });
  });

  describe('reading (CHA-20, CHA-21, CHA-23)', () => {
    it('CHA-23: messages hide removed rows and others’ unscreened photos, newest first', async () => {
      reachable({ other: { lastReadMessageId: 'm-2' } });
      prisma.message.findMany.mockResolvedValue([
        buildMessage({ id: 'm-3', conversationId: conversation.id, senderId: ME }),
        buildMessage({ id: 'm-2', conversationId: conversation.id, senderId: ME }),
      ]);
      const page = await service.messages(ME, conversation.id, 1);
      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ deletedAt: null }),
          orderBy: { id: 'desc' },
          take: 2,
        }),
      );
      expect(page.data.map((m) => m.id)).toEqual(['m-3']);
      expect(page.pageInfo).toMatchObject({ hasNextPage: true, hasPreviousPage: false });
    });

    it('CHA-15: `after` returns the oldest newer page, still newest first', async () => {
      reachable();
      prisma.message.findMany.mockResolvedValue([buildMessage({ id: 'm-4' }), buildMessage({ id: 'm-5' })]);
      const page = await service.messages(ME, conversation.id, 5, null, 'm-3');
      expect(prisma.message.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { id: 'asc' } }),
      );
      expect(page.data.map((m) => m.id)).toEqual(['m-5', 'm-4']);
      expect(page.pageInfo).toMatchObject({ hasNextPage: false, hasPreviousPage: false });
    });

    it('CHA-21: the list drops ended, blocked and unreachable conversations', async () => {
      const row = (id: string, otherId: string, matchId = `match-${id}`) => ({
        ...buildConversation({ id, matchId, lastMessageAt: TEST_NOW }),
        members: [
          buildConversationMember({ conversationId: id, userId: ME }),
          buildConversationMember({ conversationId: id, userId: otherId }),
        ],
      });
      prisma.conversation.findMany.mockResolvedValue([
        row('c1', 'u1'),
        row('c2', 'u2'),
        row('c3', 'u3'),
        row('c4', 'u4'),
      ] as never);
      prisma.match.findMany.mockResolvedValue([{ id: 'match-c2' }] as never);
      blocks.blockedAmong.mockResolvedValue(new Set(['u3']));
      prisma.user.findMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }, { id: 'u3' }] as never);
      prisma.message.findMany.mockResolvedValue([]);
      prisma.$queryRawUnsafe.mockResolvedValue([{ conversation_id: 'c1', sender_id: 'u1', unread: 3 }]);
      const { data } = await service.conversations(ME);
      expect(data.map((c) => [c.id, c.unreadCount])).toEqual([['c1', 3]]);
    });

    it('CHA-20: the unread summary skips blocked senders', async () => {
      prisma.$queryRawUnsafe.mockResolvedValue([
        { conversation_id: 'c1', sender_id: 'u1', unread: 3 },
        { conversation_id: 'c2', sender_id: 'u2', unread: 4 },
      ]);
      blocks.blockedAmong.mockResolvedValue(new Set(['u2']));
      await expect(service.unreadSummary(ME)).resolves.toEqual({ conversations: 1, messages: 3 });
    });

    it('MAT-21: the match summary carries the last message and its unread count', async () => {
      const last = buildMessage({ id: 'm-1', senderId: OTHER });
      prisma.conversation.findFirst.mockResolvedValue({
        ...conversation,
        lastMessageId: 'm-1',
        members: [me, other],
      } as never);
      prisma.message.findFirst.mockResolvedValue(last);
      prisma.$queryRawUnsafe.mockResolvedValue([
        { conversation_id: conversation.id, sender_id: OTHER, unread: 2 },
      ]);
      await expect(service.matchSummary(ME, 'match-1')).resolves.toMatchObject({
        lastMessage: { id: 'm-1', mine: false },
        unreadCount: 2,
      });
    });

    it('a malformed list cursor is NOT_FOUND', async () => {
      await expectCode(service.conversations(ME, 10, 'garbage'), ChatErrorCode.NOT_FOUND);
    });
  });

  describe('retention (CHA-27, CHA-93)', () => {
    it('CHA-93: scrubs unsent content older than 180 days and releases its files', async () => {
      prisma.message.findMany.mockResolvedValue([
        { id: 'm-1', photoFileId: 'f-1', voiceFileId: 'v-1' },
      ] as never);
      expect(await retention.scrubUnsent(TEST_NOW)).toBe(1);
      const cutoff = (prisma.message.findMany.mock.calls[0]![0] as { where: { unsentAt: { lt: Date } } })
        .where.unsentAt.lt;
      expect(TEST_NOW.getTime() - cutoff.getTime()).toBe(180 * 24 * 3600 * 1000);
      expect(files.release).toHaveBeenCalledWith('f-1', prisma);
      expect(files.release).toHaveBeenCalledWith('v-1', prisma);
      expect(prisma.message.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ text: null, scrubbedAt: TEST_NOW, voiceWaveform: [] }),
        }),
      );
    });

    it('CHA-27: hard-deletes conversations closed more than 180 days ago', async () => {
      prisma.conversation.findMany.mockResolvedValue([{ id: 'c1' }] as never);
      prisma.message.findMany.mockResolvedValue([{ photoFileId: 'f-1', voiceFileId: null }] as never);
      expect(await retention.purgeClosed(TEST_NOW)).toBe(1);
      expect(files.release).toHaveBeenCalledWith('f-1', prisma);
      expect(prisma.conversation.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['c1'] } } });
    });

    it('does nothing when nothing is due', async () => {
      prisma.message.findMany.mockResolvedValue([]);
      prisma.conversation.findMany.mockResolvedValue([]);
      expect(await retention.scrubUnsent()).toBe(0);
      expect(await retention.purgeClosed()).toBe(0);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('toChatMessage (CHA-11, CHA-91)', () => {
    it('CHA-11: my message is sent, then read once the other member read up to it', () => {
      const message = buildMessage({ id: 'm-5', senderId: ME });
      expect(toChatMessage(message, ME, null).status).toBe(MessageStatus.SENT);
      expect(toChatMessage(message, ME, 'm-4').status).toBe(MessageStatus.SENT);
      expect(toChatMessage(message, ME, 'm-5').status).toBe(MessageStatus.READ);
      expect(toChatMessage(message, OTHER, 'm-5').status).toBeNull();
    });

    it('CHA-90: unsendable for 15 minutes, only by the sender', () => {
      const message = buildMessage({ senderId: ME, createdAt: TEST_NOW });
      expect(toChatMessage(message, ME, null).unsendableUntil).toEqual(
        new Date(TEST_NOW.getTime() + 15 * MINUTE),
      );
      expect(toChatMessage(message, OTHER, null).unsendableUntil).toBeNull();
    });

    it('CHA-91: an unsent message keeps its kind and nothing else', () => {
      const message = buildMessage({
        kind: MessageKind.VOICE,
        text: null,
        voiceKey: 'k',
        voiceBucket: 'b',
        voiceDurationMs: 3000,
        voiceWaveform: [1, 2],
        unsentAt: TEST_NOW,
      });
      expect(toChatMessage(message, OTHER, null)).toMatchObject({
        kind: MessageKind.VOICE,
        voiceKey: null,
        voiceBucket: null,
        voiceDurationMs: null,
        voiceWaveform: [],
        unsentAt: TEST_NOW,
      });
    });

    it('CHA-114: a call log entry carries its call', () => {
      const message = buildMessage({
        kind: MessageKind.CALL,
        text: null,
        callId: 'call-1',
        callStatus: 'MISSED',
        callDurationS: null,
        senderId: ME,
      });
      expect(toChatMessage(message, ME, null)).toMatchObject({
        call: { id: 'call-1', status: 'MISSED', durationS: null },
        unsendableUntil: null,
      });
    });
  });
});
