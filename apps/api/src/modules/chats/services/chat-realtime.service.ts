import { Injectable } from '@nestjs/common';
import { PubSubService, type RecipientPayload } from '@core/graphql/pubsub.service';
import type { Message } from '@core/prisma/generated';
import type { ConversationReadReceipt } from '../dtos/chat.dto';

/** GraphQL subscription topics on the Redis pub/sub (CHA-13, CHA-14). */
export const CHAT_TOPICS = {
  messageAdded: 'chat.messageAdded',
  /** CHA-92. */
  messageUnsent: 'chat.messageUnsent',
  typing: 'chat.typing',
  read: 'chat.read',
} as const;

export interface TypingPayload {
  conversationId: string;
  userId: string;
  isTyping: boolean;
}

export interface MessageAddedPayload extends RecipientPayload {
  conversationId: string;
  /** The stored row; dates arrive as ISO strings after the Redis round trip. */
  message: Message;
}

export interface TypingEventPayload extends RecipientPayload, TypingPayload {}

export interface ReadPayload extends RecipientPayload {
  conversationId: string;
  receipt: ConversationReadReceipt;
}

/**
 * Realtime fan-out for chats (CHA-12..14): one publish per member, filtered by
 * `forRecipient`; the subscription resolvers check membership again on delivery.
 */
@Injectable()
export class ChatRealtimeService {
  constructor(private readonly pubsub: PubSubService) {}

  async messageAdded(userIds: string[], message: Message): Promise<void> {
    await Promise.all(
      userIds.map((recipientId) =>
        this.pubsub.publish<MessageAddedPayload>(CHAT_TOPICS.messageAdded, {
          recipientId,
          conversationId: message.conversationId,
          message,
        }),
      ),
    );
  }

  /** CHA-92: same payload as `messageAdded`, carrying the unsent row. */
  async messageUnsent(userIds: string[], message: Message): Promise<void> {
    await Promise.all(
      userIds.map((recipientId) =>
        this.pubsub.publish<MessageAddedPayload>(CHAT_TOPICS.messageUnsent, {
          recipientId,
          conversationId: message.conversationId,
          message,
        }),
      ),
    );
  }

  async conversationRead(userIds: string[], receipt: ConversationReadReceipt): Promise<void> {
    await Promise.all(
      userIds.map((recipientId) =>
        this.pubsub.publish<ReadPayload>(CHAT_TOPICS.read, { recipientId, conversationId: receipt.conversationId, receipt }),
      ),
    );
  }

  async typing(recipientId: string, payload: TypingPayload): Promise<void> {
    await this.pubsub.publish<TypingEventPayload>(CHAT_TOPICS.typing, { recipientId, ...payload });
  }
}
