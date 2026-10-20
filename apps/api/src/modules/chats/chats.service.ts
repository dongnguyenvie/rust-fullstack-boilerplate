import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import {
  FileFeatureType,
  MemberStatus,
  ChatErrorCode,
  DAY_MS,
  PhotoModerationStatus,
  MessageKind,
  MessageStatus,
  type CallStatus,
} from '@repo/core';
import type { ConversationMember, Message, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import { FilesService } from '@modules/files/files.service';
import {
  MATCH_EVENTS,
  type MatchCreatedEvent,
  type MatchUnmatchedEvent,
} from '@modules/matches/matches.events';
import { BLOCK_CHECKER, type BlockChecker, ProfilesService } from '@modules/profiles';
import { CHAT_LIMITS, CHAT_PHOTO_TYPES, CHAT_VOICE_TYPES } from './chats.constants';
import {
  CHAT_EVENTS,
  type ChatPhotoPendingEvent,
  type MessageSentEvent,
  type SentAnywayEvent,
} from './chats.events';
import {
  OFFENSIVE_TEXT_CLASSIFIER,
  type OffensiveTextClassifier,
} from './classifier/offensive-text.classifier';
import { ChatConversation, ChatMessage, ConversationReadReceipt, Icebreaker } from './dtos/chat.dto';
import type { ConversationsOutput } from './dtos/conversations.output';
import type { CreateChatPhotoUploadInput } from './dtos/create-chat-photo-upload.input';
import type { CreateChatPhotoUploadOutput } from './dtos/create-chat-photo-upload.output';
import type { CreateChatVoiceUploadInput } from './dtos/create-chat-voice-upload.input';
import type { CreateChatVoiceUploadOutput } from './dtos/create-chat-voice-upload.output';
import type { MessagesOutput } from './dtos/messages.output';
import type { SendMessageInput } from './dtos/send-message.input';
import type { UnreadSummaryOutput } from './dtos/unread-summary.output';
import type { VideoCallSettings } from './dtos/call.dto';
import { ChatError } from './chats.errors';
import { ChatLimitsService } from './services/chat-limits.service';
import { tryDecodeCursor } from '@shared/pagination/cursor';
import { paginate } from '@shared/pagination/paginate';
import { ChatRealtimeService } from './services/chat-realtime.service';
import { GifsService } from './services/gifs.service';
import { IcebreakersService } from './services/icebreakers.service';

/** CHA-28: hidden and paused members keep their chats; suspended ones are out of sight until restored (MAT-23). */
const OPEN_STATUSES: string[] = [MemberStatus.ACTIVE, MemberStatus.PAUSED, MemberStatus.HIDDEN];

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/webm': 'webm',
};

/** What the recipient may see: text, and photos once approved (CHA-8). The sender sees everything not removed. */
const VISIBLE_TO_RECIPIENT: Prisma.MessageWhereInput = {
  OR: [{ photoStatus: null }, { photoStatus: PhotoModerationStatus.APPROVED }],
};

export interface Access {
  conversationId: string;
  matchId: string;
  me: ConversationMember;
  other: ConversationMember;
  lastMessageId: string | null;
}

interface UnreadRow {
  conversation_id: string;
  sender_id: string;
  unread: number;
}

/**
 * One conversation per match (CHA-1..4), text, photo, GIF and voice messages
 * (CHA-5..11, CHA-70..85), unsend (CHA-90..93),
 * read receipts, typing and unread counts (CHA-17..20), the list (CHA-21..23),
 * closing (CHA-24..29) and rate limits (CHA-30..32).
 *
 * Every call checks that the caller is a member of an open conversation whose
 * other member is visible and not a blocked pair; anything else is `NOT_FOUND`
 * whatever the cause (CHA-29).
 */
@Injectable()
export class ChatsService {
  private readonly logger = new Logger(ChatsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly files: FilesService,
    private readonly profiles: ProfilesService,
    private readonly limits: ChatLimitsService,
    private readonly realtime: ChatRealtimeService,
    private readonly config: ConfigService,
    private readonly events: EventEmitter2,
    private readonly icebreakerCatalog: IcebreakersService,
    private readonly gifs: GifsService,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
    @Inject(OFFENSIVE_TEXT_CLASSIFIER) private readonly classifier: OffensiveTextClassifier,
  ) {}

  /** CHA-1: the match's conversation with exactly its two members. Idempotent. */
  async openForMatch(
    tx: Prisma.TransactionClient,
    matchId: string,
    userIds: [string, string],
  ): Promise<{ id: string }> {
    const conversation = await tx.conversation.upsert({
      where: { matchId },
      create: { matchId },
      update: {},
      select: { id: true },
    });
    await tx.conversationMember.createMany({
      data: userIds.map((userId) => ({ conversationId: conversation.id, userId })),
      skipDuplicates: true,
    });
    return conversation;
  }

  /**
   * MAT-4: matches emits `match.created` after its transaction commits, so the
   * conversation follows right after. `conversationForMatch` opens it too if a
   * client asks before the listener ran.
   */
  @OnEvent(MATCH_EVENTS.created)
  async onMatchCreated({ matchId, userLowId, userHighId }: MatchCreatedEvent): Promise<void> {
    try {
      await this.openForMatch(this.prisma, matchId, [userLowId, userHighId]);
    } catch (error) {
      if (!isUniqueViolation(error))
        this.logger.error(`Opening the conversation of ${matchId} failed: ${(error as Error).message}`);
    }
  }

  /** CHA-24..26: unmatch, block, deletion and ban all end the match; the conversation closes for both. */
  @OnEvent(MATCH_EVENTS.unmatched)
  async onMatchUnmatched({ matchId }: MatchUnmatchedEvent): Promise<void> {
    try {
      await this.prisma.conversation.updateMany({
        where: { matchId, closedAt: null },
        data: { closedAt: new Date() },
      });
    } catch (error) {
      this.logger.error(`Closing the conversation of ${matchId} failed: ${(error as Error).message}`);
    }
  }

  /**
   * The open conversation of an active match `userId` is in, opened on demand
   * (MAT-21 `conversationId`); null when the match is ended or foreign.
   */
  async conversationForMatch(userId: string, matchId: string): Promise<string | null> {
    const existing = await this.prisma.conversation.findFirst({
      where: { matchId, members: { some: { userId } } },
      select: { id: true, closedAt: true },
    });
    if (existing) return existing.closedAt ? null : existing.id;
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, unmatchedAt: null, OR: [{ userLowId: userId }, { userHighId: userId }] },
      select: { userLowId: true, userHighId: true },
    });
    if (!match) return null;
    try {
      return (await this.openForMatch(this.prisma, matchId, [match.userLowId, match.userHighId])).id;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      return (
        (await this.prisma.conversation.findUnique({ where: { matchId }, select: { id: true } }))?.id ?? null
      );
    }
  }

  /** MAT-21: last message and unread count of a match's conversation, as `userId` sees them. */
  async matchSummary(
    userId: string,
    matchId: string,
  ): Promise<{ lastMessage: ChatMessage | null; unreadCount: number }> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { matchId, closedAt: null, members: { some: { userId } } },
      include: { members: true },
    });
    if (!conversation?.lastMessageId) return { lastMessage: null, unreadCount: 0 };
    const other = conversation.members.find((m) => m.userId !== userId);
    const [last, unread] = await Promise.all([
      this.prisma.message.findFirst({ where: { id: conversation.lastMessageId, deletedAt: null } }),
      this.unreadRows(userId, [conversation.id]),
    ]);
    return {
      lastMessage: last ? toChatMessage(last, userId, other?.lastReadMessageId ?? null) : null,
      unreadCount: unread.reduce((sum, r) => sum + r.unread, 0),
    };
  }

  /** NTF-2: whether `userId` has the conversation open (subscribed to its typing events) right now. */
  async isViewing(userId: string, conversationId: string): Promise<boolean> {
    try {
      return await this.redis.exists(viewingKey(userId, conversationId));
    } catch {
      return false;
    }
  }

  /** Presence marker refreshed while the typing subscription is open. */
  async markViewing(userId: string, conversationId: string, viewing: boolean): Promise<void> {
    try {
      if (viewing) await this.redis.set(viewingKey(userId, conversationId), '1', CHAT_LIMITS.viewingTtlS);
      else await this.redis.del(viewingKey(userId, conversationId));
    } catch (error) {
      this.logger.warn(`Viewing presence unavailable: ${(error as Error).message}`);
    }
  }

  /** CHA-21..23: open conversations with at least one message, latest first. */
  async conversations(
    userId: string,
    first?: number | null,
    after?: string | null,
  ): Promise<ConversationsOutput> {
    const take = pageSize(first, CHAT_LIMITS.conversationsPageSize);
    const cursor = after ? decodeConversationCursor(after) : null;
    const rows = await this.prisma.conversation.findMany({
      where: {
        closedAt: null,
        lastMessageAt: { not: null },
        members: { some: { userId } },
        ...(cursor && {
          OR: [{ lastMessageAt: { lt: cursor.at } }, { lastMessageAt: cursor.at, id: { lt: cursor.id } }],
        }),
      },
      orderBy: [{ lastMessageAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      include: { members: true },
    });
    const { data: page, pageInfo } = paginate(rows, {
      first: take,
      after,
      cursorOf: (row) => ({ at: row.lastMessageAt!.toISOString(), id: row.id }),
    });
    return { data: await this.toConversations(userId, page), pageInfo };
  }

  /** One conversation for the chat screen header. */
  async conversation(userId: string, conversationId: string): Promise<ChatConversation> {
    await this.access(userId, conversationId);
    const row = await this.prisma.conversation.findUniqueOrThrow({
      where: { id: conversationId },
      include: { members: true },
    });
    const [conversation] = await this.toConversations(userId, [row]);
    if (!conversation) throw new ChatError(ChatErrorCode.NOT_FOUND);
    return conversation;
  }

  /**
   * CHA-23, CHA-15: newest first, 50 per page. `before` pages back in history;
   * `after` returns the oldest page newer than a known id (reconnect catch-up),
   * still newest first, with `hasPreviousPage` when more newer ones remain.
   */
  async messages(
    userId: string,
    conversationId: string,
    first?: number | null,
    before?: string | null,
    after?: string | null,
  ): Promise<MessagesOutput> {
    const access = await this.access(userId, conversationId);
    const take = pageSize(first, CHAT_LIMITS.messagesPageSize);
    const where: Prisma.MessageWhereInput = {
      conversationId,
      deletedAt: null,
      OR: [{ senderId: userId }, VISIBLE_TO_RECIPIENT],
      ...(before && { id: { lt: before } }),
      ...(after && { id: { gt: after } }),
    };
    const rows = await this.prisma.message.findMany({
      where,
      orderBy: { id: after ? 'asc' : 'desc' },
      take: take + 1,
    });
    const more = rows.length > take;
    const page = rows.slice(0, take);
    if (after) page.reverse();
    const data = page.map((m) => toChatMessage(m, userId, access.other.lastReadMessageId));
    return {
      data,
      pageInfo: {
        hasNextPage: after ? false : more,
        hasPreviousPage: after ? more : false,
        startCursor: data[0]?.id ?? null,
        endCursor: data[data.length - 1]?.id ?? null,
      },
    };
  }

  /** Step 1 of a photo message: a private presigned PUT (CHA-7). */
  async createPhotoUpload(
    userId: string,
    input: CreateChatPhotoUploadInput,
  ): Promise<CreateChatPhotoUploadOutput> {
    if (!CHAT_PHOTO_TYPES.includes(input.contentType) || input.sizeBytes > CHAT_LIMITS.photoMaxBytes) {
      throw new ChatError(ChatErrorCode.PHOTO_UNSUPPORTED);
    }
    const upload = await this.files.createPresignedUpload(
      {
        filename: `chat.${EXTENSIONS[input.contentType]}`,
        contentType: input.contentType,
        fileSize: input.sizeBytes,
        featureType: FileFeatureType.CHAT_PHOTO,
        isPublic: false,
      },
      userId,
    );
    return { uploadId: upload.file.id, uploadUrl: upload.uploadUrl, expiresAt: upload.expiresAt };
  }

  /** CHA-82 step 1: a private presigned PUT for a voice note (CHA-81). */
  async createVoiceUpload(
    userId: string,
    input: CreateChatVoiceUploadInput,
  ): Promise<CreateChatVoiceUploadOutput> {
    if (!CHAT_VOICE_TYPES.includes(input.contentType) || input.sizeBytes > CHAT_LIMITS.voiceMaxBytes) {
      throw new ChatError(ChatErrorCode.VOICE_INVALID);
    }
    const upload = await this.files.createPresignedUpload(
      {
        filename: `voice.${EXTENSIONS[input.contentType]}`,
        contentType: input.contentType,
        fileSize: input.sizeBytes,
        featureType: FileFeatureType.CHAT_VOICE,
        isPublic: false,
      },
      userId,
    );
    return { uploadId: upload.file.id, uploadUrl: upload.uploadUrl, expiresAt: upload.expiresAt };
  }

  /** CHA-50..54: suggested openers while the conversation has no message yet. */
  async icebreakers(userId: string, conversationId: string, locale?: string | null): Promise<Icebreaker[]> {
    const access = await this.access(userId, conversationId);
    if (access.lastMessageId) return [];
    return this.icebreakerCatalog.suggest(access.conversationId, userId, access.other.userId, locale);
  }

  /** CHA-5..9, CHA-30..32, CHA-60..65. Idempotent on `clientMessageId`. */
  async sendMessage(userId: string, input: SendMessageInput): Promise<ChatMessage> {
    const access = await this.access(userId, input.conversationId);

    const replay = await this.findByClientId(userId, input.clientMessageId);
    if (replay) return this.replay(replay, access);

    const text = input.text?.trim() ?? '';
    const kind = messageKind(input);
    if (kind === MessageKind.TEXT) {
      if (!text) throw new ChatError(ChatErrorCode.MESSAGE_EMPTY);
      if ([...text].length > CHAT_LIMITS.textMax) throw new ChatError(ChatErrorCode.MESSAGE_TOO_LONG);
    }
    const duration = input.voiceDurationMs ?? 0;
    if (
      kind === MessageKind.VOICE &&
      (duration < CHAT_LIMITS.voiceMinMs || duration > CHAT_LIMITS.voiceMaxMs)
    ) {
      throw new ChatError(ChatErrorCode.VOICE_INVALID);
    }
    // CHA-60: before any limit is consumed, so an "Edit" costs nothing.
    const risky = kind === MessageKind.TEXT && (await this.classifier.isRisky(text));
    if (risky && !input.confirmed) throw new ChatError(ChatErrorCode.CONFIRM_REQUIRED);
    // CHA-73: checked before a slot is used, so a stale picker result costs nothing either.
    const gif = kind === MessageKind.GIF ? await this.gifs.byId(input.gifId!) : null;
    if (kind === MessageKind.GIF && !gif) throw new ChatError(ChatErrorCode.GIF_UNAVAILABLE);

    await this.limits.consumeMessage(userId, access.conversationId, kind);
    if (kind === MessageKind.TEXT) await this.limits.checkSpam(userId, access.conversationId, text);

    const photo = kind === MessageKind.PHOTO ? await this.confirmPhoto(userId, input.photoUploadId!) : null;
    const voice = kind === MessageKind.VOICE ? await this.confirmVoice(userId, input.voiceUploadId!) : null;
    // MOD-11: every chat photo goes through moderation's screening first.
    const photoStatus = photo ? PhotoModerationStatus.PENDING : null;
    const visible = photoStatus !== PhotoModerationStatus.PENDING;

    let message: Message;
    try {
      message = await this.prisma.$transaction(async (tx) => {
        if (photo && !(await this.files.attach(photo.id, userId, tx)))
          throw new ChatError(ChatErrorCode.PHOTO_UNSUPPORTED);
        if (voice && !(await this.files.attach(voice.id, userId, tx)))
          throw new ChatError(ChatErrorCode.VOICE_INVALID);
        const row = await tx.message.create({
          data: {
            conversationId: access.conversationId,
            senderId: userId,
            kind,
            text: kind === MessageKind.TEXT ? text : null,
            photoFileId: photo?.id,
            photoKey: photo?.key,
            photoBucket: photo?.bucket,
            photoStatus,
            gifProvider: gif?.provider,
            gifId: gif?.id,
            gifUrl: gif?.url,
            gifStillUrl: gif?.stillUrl,
            gifWidth: gif?.width,
            gifHeight: gif?.height,
            voiceFileId: voice?.id,
            voiceKey: voice?.key,
            voiceBucket: voice?.bucket,
            voiceDurationMs: voice ? duration : null,
            voiceWaveform: voice ? waveform(input.voiceWaveform) : [],
            clientMessageId: input.clientMessageId,
          },
        });
        if (visible) await bumpLastMessage(tx, row);
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // CHA-9: a concurrent retry won the insert.
      const winner = await this.findByClientId(userId, input.clientMessageId);
      if (!winner) throw error;
      return this.replay(winner, access);
    }

    if (visible) this.delivered(message, access);
    else if (message.photoKey && message.photoBucket) {
      const pending: ChatPhotoPendingEvent = {
        messageId: message.id,
        senderId: userId,
        storageKey: message.photoKey,
        bucket: message.photoBucket,
      };
      this.events.emit(CHAT_EVENTS.photoPending, pending);
    }
    if (risky) {
      const sentAnyway: SentAnywayEvent = {
        userId,
        conversationId: access.conversationId,
        messageId: message.id,
      };
      this.events.emit(CHAT_EVENTS.sentAnyway, sentAnyway);
    }
    return toChatMessage(message, userId, access.other.lastReadMessageId);
  }

  /**
   * CHA-8: screening result for a chat photo, called by moderation (M4). An
   * approved photo is delivered now; a rejected one is removed and the sender
   * told through `messageAdded` with the message gone from history.
   */
  async resolvePhoto(messageId: string, approved: boolean): Promise<void> {
    const message = await this.prisma.message.findUnique({ where: { id: messageId } });
    if (!message || message.photoStatus !== PhotoModerationStatus.PENDING) return;
    if (message.unsentAt) {
      // CHA-91: unsent while pending; the file stays for evidence (CHA-93) but nothing is delivered.
      const photoStatus = approved ? PhotoModerationStatus.APPROVED : PhotoModerationStatus.REJECTED;
      await this.prisma.message.update({ where: { id: messageId }, data: { photoStatus } });
      return;
    }
    if (!approved) {
      await this.prisma.$transaction(async (tx) => {
        await tx.message.update({
          where: { id: messageId },
          data: { photoStatus: PhotoModerationStatus.REJECTED, deletedAt: new Date() },
        });
        if (message.photoFileId) await this.files.release(message.photoFileId, tx);
      });
      return;
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.message.update({
        where: { id: messageId },
        data: { photoStatus: PhotoModerationStatus.APPROVED },
      });
      await bumpLastMessage(tx, row);
      return row;
    });
    const members = await this.prisma.conversationMember.findMany({
      where: { conversationId: message.conversationId },
    });
    const conversation = await this.prisma.conversation.findUnique({ where: { id: message.conversationId } });
    const me = members.find((m) => m.userId === message.senderId);
    const other = members.find((m) => m.userId !== message.senderId);
    if (!conversation || conversation.closedAt || !me || !other) return;
    this.delivered(updated, {
      conversationId: conversation.id,
      matchId: conversation.matchId,
      me,
      other,
      lastMessageId: null,
    });
  }

  /**
   * CHA-90..92: hides the content of the caller's own message for both members
   * within 15 minutes. The row keeps it for report evidence (CHA-93).
   */
  async unsendMessage(userId: string, messageId: string): Promise<ChatMessage> {
    const message = await this.prisma.message.findFirst({
      where: { id: messageId, senderId: userId, deletedAt: null },
    });
    // CHA-114: a call log entry is never unsendable.
    if (!message || message.kind === MessageKind.CALL) throw new ChatError(ChatErrorCode.NOT_FOUND);
    const access = await this.access(userId, message.conversationId);
    if (message.unsentAt) return toChatMessage(message, userId, access.other.lastReadMessageId);
    if (Date.now() - message.createdAt.getTime() > CHAT_LIMITS.unsendWindowMs)
      throw new ChatError(ChatErrorCode.UNSEND_EXPIRED);

    const updated = await this.prisma.message.update({
      where: { id: messageId },
      data: { unsentAt: new Date() },
    });
    // A photo still in screening was never shown to the recipient; only the sender's devices need the event.
    const recipients =
      message.photoStatus === PhotoModerationStatus.PENDING ? [userId] : [userId, access.other.userId];
    void this.realtime
      .messageUnsent(recipients, updated)
      .catch((error: Error) => this.logger.warn(`messageUnsent publish failed: ${error.message}`));
    return toChatMessage(updated, userId, access.other.lastReadMessageId);
  }

  /**
   * CHA-114: the log entry of a final call, sent by the caller. Idempotent on
   * the call id; moves the conversation to the top and reaches both members.
   */
  async addCallLog(call: {
    id: string;
    conversationId: string;
    callerId: string;
    calleeId: string;
    status: string;
    durationS: number | null;
  }): Promise<void> {
    let message: Message;
    try {
      message = await this.prisma.$transaction(async (tx) => {
        const row = await tx.message.create({
          data: {
            conversationId: call.conversationId,
            senderId: call.callerId,
            kind: MessageKind.CALL,
            callId: call.id,
            callStatus: call.status,
            callDurationS: call.durationS,
            clientMessageId: `call:${call.id}`,
          },
        });
        await bumpLastMessage(tx, row);
        return row;
      });
    } catch (error) {
      if (isUniqueViolation(error)) return;
      throw error;
    }
    void this.realtime
      .messageAdded([call.callerId, call.calleeId], message)
      .catch((error: Error) => this.logger.warn(`messageAdded publish failed: ${error.message}`));
  }

  /** CHA-17: moves the caller's read position forward only. */
  async markRead(
    userId: string,
    conversationId: string,
    messageId: string,
  ): Promise<ConversationReadReceipt> {
    const access = await this.access(userId, conversationId);
    const target = await this.prisma.message.findFirst({
      where: {
        id: messageId,
        conversationId,
        deletedAt: null,
        OR: [{ senderId: userId }, VISIBLE_TO_RECIPIENT],
      },
      select: { id: true },
    });
    if (!target) throw new ChatError(ChatErrorCode.NOT_FOUND);

    const now = new Date();
    const moved = await this.prisma.conversationMember.updateMany({
      where: {
        conversationId,
        userId,
        OR: [{ lastReadMessageId: null }, { lastReadMessageId: { lt: messageId } }],
      },
      data: { lastReadMessageId: messageId, lastReadAt: now },
    });
    const member = moved.count
      ? { ...access.me, lastReadMessageId: messageId, lastReadAt: now }
      : await this.prisma.conversationMember.findUniqueOrThrow({
          where: { conversationId_userId: { conversationId, userId } },
        });
    const receipt = toReceipt(member);
    if (moved.count) await this.realtime.conversationRead([userId, access.other.userId], receipt);
    return receipt;
  }

  /** CHA-19: ephemeral, never stored in the database. */
  async setTyping(userId: string, conversationId: string, isTyping: boolean): Promise<boolean> {
    const access = await this.access(userId, conversationId);
    const key = typingKey(conversationId, userId);
    if (isTyping) await this.redis.set(key, '1', CHAT_LIMITS.typingTtlS);
    else await this.redis.del(key);
    await this.realtime.typing(access.other.userId, { conversationId, userId, isTyping });
    return true;
  }

  /** CHA-20: tab badges. */
  async unreadSummary(userId: string): Promise<UnreadSummaryOutput> {
    const rows = await this.visibleUnread(userId, await this.unreadRows(userId, null));
    return { conversations: rows.length, messages: rows.reduce((sum, r) => sum + r.unread, 0) };
  }

  /** Membership check for subscriptions; false instead of throwing. */
  async canAccess(userId: string, conversationId: string): Promise<boolean> {
    try {
      await this.access(userId, conversationId);
      return true;
    } catch {
      return false;
    }
  }

  /** Signed URL for a photo message, valid a few minutes; only members reach a message (CHA-2). */
  async photoUrl(message: Pick<ChatMessage, 'photoKey' | 'photoBucket'>): Promise<string | null> {
    if (!message.photoKey || !message.photoBucket) return null;
    return this.files.getReadUrl(message.photoKey, message.photoBucket, false, CHAT_LIMITS.photoUrlTtlS);
  }

  /** CHA-82: signed URL for a voice note, same rules as `photoUrl`. */
  async voiceUrl(message: Pick<ChatMessage, 'voiceKey' | 'voiceBucket'>): Promise<string | null> {
    if (!message.voiceKey || !message.voiceBucket) return null;
    return this.files.getReadUrl(message.voiceKey, message.voiceBucket, false, CHAT_LIMITS.photoUrlTtlS);
  }

  /**
   * CHA-93: unsent content older than 180 days is cleared and its file
   * released; evidence snapshots taken before keep their own copy.
   */
  async scrubUnsent(now = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - CHAT_LIMITS.unsentRetentionDays * DAY_MS);
    const rows = await this.prisma.message.findMany({
      where: { unsentAt: { lt: cutoff }, scrubbedAt: null },
      select: { id: true, photoFileId: true, voiceFileId: true },
      take: 500,
    });
    if (!rows.length) return 0;
    await this.prisma.$transaction(async (tx) => {
      for (const row of rows) {
        if (row.photoFileId) await this.files.release(row.photoFileId, tx);
        if (row.voiceFileId) await this.files.release(row.voiceFileId, tx);
      }
      await tx.message.updateMany({
        where: { id: { in: rows.map((r) => r.id) } },
        data: {
          scrubbedAt: now,
          text: null,
          photoFileId: null,
          photoKey: null,
          photoBucket: null,
          gifProvider: null,
          gifId: null,
          gifUrl: null,
          gifStillUrl: null,
          gifWidth: null,
          gifHeight: null,
          voiceFileId: null,
          voiceKey: null,
          voiceBucket: null,
          voiceWaveform: [],
        },
      });
    });
    return rows.length;
  }

  /** CHA-27: hard-deletes conversations closed more than 180 days ago, and their photo files. */
  async purgeClosed(now = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - CHAT_LIMITS.retentionDays * DAY_MS);
    const closed = await this.prisma.conversation.findMany({
      where: { closedAt: { lt: cutoff } },
      select: { id: true },
      take: 500,
    });
    if (!closed.length) return 0;
    const ids = closed.map((c) => c.id);
    await this.prisma.$transaction(async (tx) => {
      const files = await tx.message.findMany({
        where: {
          conversationId: { in: ids },
          OR: [{ photoFileId: { not: null } }, { voiceFileId: { not: null } }],
        },
        select: { photoFileId: true, voiceFileId: true },
      });
      for (const { photoFileId, voiceFileId } of files) {
        if (photoFileId) await this.files.release(photoFileId, tx);
        if (voiceFileId) await this.files.release(voiceFileId, tx);
      }
      await tx.conversation.deleteMany({ where: { id: { in: ids } } });
    });
    return ids.length;
  }

  /**
   * CHA-29: the caller is a member of an open conversation, both members are
   * reachable and the pair is not blocked. Every refusal is `NOT_FOUND`.
   */
  async access(userId: string, conversationId: string): Promise<Access> {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { members: true },
    });
    const me = conversation?.members.find((m) => m.userId === userId);
    const other = conversation?.members.find((m) => m.userId !== userId);
    if (!conversation || conversation.closedAt || !me || !other) throw new ChatError(ChatErrorCode.NOT_FOUND);

    const [match, users, blocked] = await Promise.all([
      this.prisma.match.findUnique({ where: { id: conversation.matchId }, select: { unmatchedAt: true } }),
      this.prisma.user.count({
        where: { id: { in: [userId, other.userId] }, status: { in: OPEN_STATUSES } },
      }),
      this.blocks.blockedAmong(userId, [other.userId]),
    ]);
    if (!match || match.unmatchedAt || users !== 2 || blocked.has(other.userId)) {
      throw new ChatError(ChatErrorCode.NOT_FOUND);
    }
    return {
      conversationId: conversation.id,
      matchId: conversation.matchId,
      me,
      other,
      lastMessageId: conversation.lastMessageId,
    };
  }

  private findByClientId(senderId: string, clientMessageId: string) {
    return this.prisma.message.findUnique({
      where: { senderId_clientMessageId: { senderId, clientMessageId } },
    });
  }

  /** CHA-9: the stored message, if it belongs to this conversation; another conversation's id is `NOT_FOUND`. */
  private replay(message: Message, access: Access): ChatMessage {
    if (message.conversationId !== access.conversationId) throw new ChatError(ChatErrorCode.NOT_FOUND);
    return toChatMessage(message, access.me.userId, access.other.lastReadMessageId);
  }

  /** Confirms the upload (S3 size and type check) and that it is the caller's chat photo. */
  private async confirmPhoto(userId: string, uploadId: string) {
    let file;
    try {
      file = await this.files.confirmUpload(uploadId, userId);
    } catch {
      throw new ChatError(ChatErrorCode.PHOTO_UNSUPPORTED);
    }
    if (file.featureType !== FileFeatureType.CHAT_PHOTO || !CHAT_PHOTO_TYPES.includes(file.contentType)) {
      throw new ChatError(ChatErrorCode.PHOTO_UNSUPPORTED);
    }
    return file;
  }

  /** CHA-82: the confirmed upload must be the caller's chat voice note of an accepted type. */
  private async confirmVoice(userId: string, uploadId: string) {
    let file;
    try {
      file = await this.files.confirmUpload(uploadId, userId);
    } catch {
      throw new ChatError(ChatErrorCode.VOICE_INVALID);
    }
    if (file.featureType !== FileFeatureType.CHAT_VOICE || !CHAT_VOICE_TYPES.includes(file.contentType)) {
      throw new ChatError(ChatErrorCode.VOICE_INVALID);
    }
    return file;
  }

  /** After commit: realtime to both members and `message.sent` for notifications and analytics. */
  private delivered(message: Message, access: Access): void {
    const recipientId = access.me.userId === message.senderId ? access.other.userId : access.me.userId;
    void this.realtime
      .messageAdded([message.senderId, recipientId], message)
      .catch((error: Error) => this.logger.warn(`messageAdded publish failed: ${error.message}`));
    const event: MessageSentEvent = {
      messageId: message.id,
      conversationId: message.conversationId,
      matchId: access.matchId,
      senderId: message.senderId,
      recipientId,
      kind: message.kind as MessageKind,
      text: message.text ? message.text.slice(0, 80) : null,
      first: !access.lastMessageId,
      createdAt: message.createdAt,
    };
    this.events.emit(CHAT_EVENTS.messageSent, event);
  }

  private async toConversations(
    userId: string,
    rows: Prisma.ConversationGetPayload<{ include: { members: true } }>[],
  ): Promise<ChatConversation[]> {
    if (!rows.length) return [];
    const pairs = rows
      .map((row) => ({
        row,
        me: row.members.find((m) => m.userId === userId),
        other: row.members.find((m) => m.userId !== userId),
      }))
      .filter(
        (p): p is typeof p & { me: ConversationMember; other: ConversationMember } => !!p.me && !!p.other,
      );
    const otherIds = pairs.map((p) => p.other.userId);
    const lastIds = pairs.map((p) => p.row.lastMessageId).filter((id): id is string => !!id);

    const [ended, blocked, reachable, profiles, lastMessages, unread] = await Promise.all([
      this.prisma.match.findMany({
        where: { id: { in: pairs.map((p) => p.row.matchId) }, unmatchedAt: { not: null } },
        select: { id: true },
      }),
      this.blocks.blockedAmong(userId, otherIds),
      this.prisma.user.findMany({
        where: { id: { in: otherIds }, status: { in: OPEN_STATUSES } },
        select: { id: true },
      }),
      this.profiles.publicProfiles(userId, otherIds),
      this.prisma.message.findMany({ where: { id: { in: lastIds }, deletedAt: null } }),
      this.unreadRows(
        userId,
        pairs.map((p) => p.row.id),
      ),
    ]);
    const endedIds = new Set(ended.map((m) => m.id));
    const reachableIds = new Set(reachable.map((u) => u.id));
    const lastById = new Map(lastMessages.map((m) => [m.id, m]));
    const unreadById = new Map(unread.map((r) => [r.conversation_id, r.unread]));

    return pairs
      .filter(
        (p) =>
          !endedIds.has(p.row.matchId) && reachableIds.has(p.other.userId) && !blocked.has(p.other.userId),
      )
      .map(({ row, me, other }) => {
        const last = row.lastMessageId ? lastById.get(row.lastMessageId) : undefined;
        return {
          id: row.id,
          matchId: row.matchId,
          otherUserId: other.userId,
          other: profiles.get(other.userId) ?? null,
          lastMessage: last ? toChatMessage(last, userId, other.lastReadMessageId) : null,
          lastMessageAt: row.lastMessageAt,
          unreadCount: unreadById.get(row.id) ?? 0,
          otherLastReadMessageId: other.lastReadMessageId,
          videoCalls: videoCallSettings(me, other),
          createdAt: row.createdAt,
        };
      });
  }

  /**
   * CHA-20: unread messages from the other member per open conversation, the
   * sender still reachable. `conversationIds` null means all of the member's.
   */
  private unreadRows(userId: string, conversationIds: string[] | null): Promise<UnreadRow[]> {
    const scope = conversationIds;
    if (scope && !scope.length) return Promise.resolve([]);
    return this.prisma.$queryRawUnsafe<UnreadRow[]>(
      `SELECT m.conversation_id::text AS conversation_id, m.sender_id::text AS sender_id, count(*)::int AS unread
         FROM conversation_members me
         JOIN conversations c ON c.id = me.conversation_id AND c.closed_at IS NULL
         JOIN messages m ON m.conversation_id = me.conversation_id
         JOIN users u ON u.id = m.sender_id
        WHERE me.user_id = $1::uuid
          AND m.sender_id <> me.user_id
          AND m.deleted_at IS NULL
          AND m.unsent_at IS NULL
          AND (m.photo_status IS NULL OR m.photo_status = '${PhotoModerationStatus.APPROVED}')
          AND (me.last_read_message_id IS NULL OR m.id > me.last_read_message_id)
          AND u.status = ANY($2::text[])
          ${scope ? 'AND me.conversation_id = ANY($3::uuid[])' : ''}
        GROUP BY m.conversation_id, m.sender_id`,
      userId,
      OPEN_STATUSES,
      ...(scope ? [scope] : []),
    );
  }

  private async visibleUnread(userId: string, rows: UnreadRow[]): Promise<UnreadRow[]> {
    if (!rows.length) return rows;
    const blocked = await this.blocks.blockedAmong(
      userId,
      rows.map((r) => r.sender_id),
    );
    return rows.filter((r) => !blocked.has(r.sender_id));
  }
}

/** Moves the conversation's last message forward; never back (an older photo approved late does not jump the list). */
async function bumpLastMessage(tx: Prisma.TransactionClient, message: Message): Promise<void> {
  await tx.conversation.updateMany({
    where: {
      id: message.conversationId,
      OR: [{ lastMessageId: null }, { lastMessageId: { lt: message.id } }],
    },
    data: { lastMessageId: message.id, lastMessageAt: message.createdAt },
  });
}

/** CHA-5: exactly one content field decides the kind. */
function messageKind(input: SendMessageInput): MessageKind {
  const kinds = [
    input.text?.trim() ? MessageKind.TEXT : null,
    input.photoUploadId ? MessageKind.PHOTO : null,
    input.gifId ? MessageKind.GIF : null,
    input.voiceUploadId ? MessageKind.VOICE : null,
  ].filter((k): k is MessageKind => !!k);
  if (kinds.length > 1) {
    throw new ChatError(input.voiceUploadId ? ChatErrorCode.VOICE_INVALID : ChatErrorCode.PHOTO_UNSUPPORTED);
  }
  return kinds[0] ?? MessageKind.TEXT;
}

/** CHA-83: at most 48 samples, each clamped to 0–100. */
function waveform(samples: number[] | null | undefined): number[] {
  return (samples ?? [])
    .slice(0, CHAT_LIMITS.voiceWaveformSamples)
    .map((v) => Math.min(100, Math.max(0, Math.round(v))));
}

export function toChatMessage(
  message: Message,
  viewerId: string,
  otherLastReadId: string | null,
): ChatMessage {
  const mine = message.senderId === viewerId;
  let status: MessageStatus | null = null;
  if (mine) {
    if (message.photoStatus === PhotoModerationStatus.PENDING) status = MessageStatus.SENDING;
    else status = otherLastReadId && otherLastReadId >= message.id ? MessageStatus.READ : MessageStatus.SENT;
  }
  // CHA-91: an unsent message keeps its kind and nothing else, for both members.
  const unsent = !!message.unsentAt;
  const unsendableUntil = new Date(message.createdAt.getTime() + CHAT_LIMITS.unsendWindowMs);
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    kind: message.kind as MessageKind,
    text: unsent ? null : message.text,
    gif:
      !unsent && message.gifId && message.gifUrl && message.gifStillUrl
        ? {
            id: message.gifId,
            url: message.gifUrl,
            stillUrl: message.gifStillUrl,
            width: message.gifWidth ?? 200,
            height: message.gifHeight ?? 200,
            title: '',
          }
        : null,
    voiceDurationMs: unsent ? null : message.voiceDurationMs,
    voiceWaveform: unsent ? [] : (message.voiceWaveform ?? []),
    call:
      message.callId && message.callStatus
        ? { id: message.callId, status: message.callStatus as CallStatus, durationS: message.callDurationS }
        : null,
    unsentAt: message.unsentAt,
    unsendableUntil: mine && !unsent && message.kind !== MessageKind.CALL ? unsendableUntil : null,
    mine,
    status,
    clientMessageId: message.clientMessageId,
    createdAt: message.createdAt,
    photoKey: unsent ? null : message.photoKey,
    photoBucket: unsent ? null : message.photoBucket,
    voiceKey: unsent ? null : message.voiceKey,
    voiceBucket: unsent ? null : message.voiceBucket,
  };
}

/** CHA-100, CHA-101. */
export function videoCallSettings(
  me: Pick<ConversationMember, 'videoCallsEnabled'>,
  other: Pick<ConversationMember, 'videoCallsEnabled'>,
): VideoCallSettings {
  return {
    mine: me.videoCallsEnabled,
    theirs: other.videoCallsEnabled,
    unlocked: me.videoCallsEnabled && other.videoCallsEnabled,
  };
}

function toReceipt(member: ConversationMember): ConversationReadReceipt {
  return {
    conversationId: member.conversationId,
    userId: member.userId,
    lastReadMessageId: member.lastReadMessageId,
    lastReadAt: member.lastReadAt,
  };
}

function pageSize(first: number | null | undefined, fallback: number): number {
  return Math.min(Math.max(first ?? fallback, 1), CHAT_LIMITS.pageSizeMax);
}

export const typingKey = (conversationId: string, userId: string) =>
  `chats:typing:${conversationId}:${userId}`;
const viewingKey = (userId: string, conversationId: string) => `chats:viewing:${userId}:${conversationId}`;

function decodeConversationCursor(cursor: string): { at: Date; id: string } {
  const value = tryDecodeCursor<{ at: string; id: string }>(cursor);
  const at = new Date(value?.at ?? '');
  if (typeof value?.id !== 'string' || Number.isNaN(at.getTime()) || !/^[0-9a-f-]{36}$/i.test(value.id)) {
    throw new ChatError(ChatErrorCode.NOT_FOUND);
  }
  return { at, id: value.id };
}
