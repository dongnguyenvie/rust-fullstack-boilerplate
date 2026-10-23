import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ChatErrorCode, PhotoModerationStatus, MessageKind } from '@repo/core';
import type { Message, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import { FilesService } from '@modules/files';
import { CHAT_LIMITS } from '../chats.constants';
import {
  CHAT_EVENTS,
  type ChatPhotoPendingEvent,
  type MessageSentEvent,
  type SentAnywayEvent,
} from '../chats.events';
import { ChatError } from '../chats.errors';
import {
  OFFENSIVE_TEXT_CLASSIFIER,
  type OffensiveTextClassifier,
} from '../classifier/offensive-text.classifier';
import type { ChatMessage } from '../dtos/chat.dto';
import type { SendMessageInput } from '../dtos/send-message.input';
import { type Access, ChatAccessService } from './chat-access.service';
import { ChatLimitsService } from './chat-limits.service';
import { ChatMediaService } from './chat-media.service';
import { ChatRealtimeService } from './chat-realtime.service';
import { toChatMessage } from '../utils/chats.util';
import { GifsService } from './gifs.service';

/**
 * Writing messages: text, photo, GIF and voice sends (CHA-5..11, CHA-70..85)
 * with rate limits (CHA-30..32) and "Are you sure?" (CHA-60..65), the
 * screening result of a chat photo (CHA-8), unsend (CHA-90..93) and the call
 * log entry (CHA-114). Every call checks reachability first (CHA-29).
 */
@Injectable()
export class ChatMessagesService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('ChatsService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly limits: ChatLimitsService,
    private readonly realtime: ChatRealtimeService,
    private readonly events: EventEmitter2,
    private readonly gifs: GifsService,
    private readonly chatAccess: ChatAccessService,
    private readonly media: ChatMediaService,
    @Inject(OFFENSIVE_TEXT_CLASSIFIER) private readonly classifier: OffensiveTextClassifier,
  ) {}

  /** CHA-5..9, CHA-30..32, CHA-60..65. Idempotent on `clientMessageId`. */
  async sendMessage(userId: string, input: SendMessageInput): Promise<ChatMessage> {
    const access = await this.chatAccess.access(userId, input.conversationId);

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

    const photo =
      kind === MessageKind.PHOTO ? await this.media.confirmPhoto(userId, input.photoUploadId!) : null;
    const voice =
      kind === MessageKind.VOICE ? await this.media.confirmVoice(userId, input.voiceUploadId!) : null;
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
    const access = await this.chatAccess.access(userId, message.conversationId);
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
