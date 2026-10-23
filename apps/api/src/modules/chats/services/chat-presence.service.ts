import { Injectable, Logger } from '@nestjs/common';
import { ChatErrorCode } from '@repo/core';
import type { ConversationMember } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { CHAT_LIMITS } from '../chats.constants';
import { ChatError } from '../chats.errors';
import type { ConversationReadReceipt } from '../dtos/chat.dto';
import { ChatAccessService } from './chat-access.service';
import { ChatRealtimeService } from './chat-realtime.service';
import { VISIBLE_TO_RECIPIENT } from '../utils/chats.util';

/**
 * Read receipts (CHA-17), typing (CHA-19) and the viewing presence that tells
 * notifications a member has the conversation open (CHA-16, NTF-2).
 */
@Injectable()
export class ChatPresenceService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('ChatsService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly realtime: ChatRealtimeService,
    private readonly chatAccess: ChatAccessService,
  ) {}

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

  /** CHA-17: moves the caller's read position forward only. */
  async markRead(
    userId: string,
    conversationId: string,
    messageId: string,
  ): Promise<ConversationReadReceipt> {
    const access = await this.chatAccess.access(userId, conversationId);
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
    const access = await this.chatAccess.access(userId, conversationId);
    const key = typingKey(conversationId, userId);
    if (isTyping) await this.redis.set(key, '1', CHAT_LIMITS.typingTtlS);
    else await this.redis.del(key);
    await this.realtime.typing(access.other.userId, { conversationId, userId, isTyping });
    return true;
  }
}

function toReceipt(member: ConversationMember): ConversationReadReceipt {
  return {
    conversationId: member.conversationId,
    userId: member.userId,
    lastReadMessageId: member.lastReadMessageId,
    lastReadAt: member.lastReadAt,
  };
}

export const typingKey = (conversationId: string, userId: string) =>
  `chats:typing:${conversationId}:${userId}`;
const viewingKey = (userId: string, conversationId: string) => `chats:viewing:${userId}:${conversationId}`;
