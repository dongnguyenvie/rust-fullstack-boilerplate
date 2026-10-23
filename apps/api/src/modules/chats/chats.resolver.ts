import { Args, Mutation, Parent, Query, ResolveField, Resolver, Subscription } from '@nestjs/graphql';
import { ChatErrorCode } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PubSubService } from '@core/graphql/pubsub.service';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { CHAT_LIMITS } from './chats.constants';
import { ChatsService } from './chats.service';
import { ChatMessage, ConversationReadReceipt } from './dtos/chat.dto';
import { ConversationInput } from './dtos/conversation.input';
import { ConversationOutput } from './dtos/conversation.output';
import { ConversationReadInput } from './dtos/conversation-read.input';
import { ConversationReadOutput } from './dtos/conversation-read.output';
import { ConversationsInput } from './dtos/conversations.input';
import { ConversationsOutput } from './dtos/conversations.output';
import { CreateChatPhotoUploadInput } from './dtos/create-chat-photo-upload.input';
import { CreateChatPhotoUploadOutput } from './dtos/create-chat-photo-upload.output';
import { CreateChatVoiceUploadInput } from './dtos/create-chat-voice-upload.input';
import { CreateChatVoiceUploadOutput } from './dtos/create-chat-voice-upload.output';
import { IcebreakersInput } from './dtos/icebreakers.input';
import { IcebreakersOutput } from './dtos/icebreakers.output';
import { MarkConversationReadInput } from './dtos/mark-conversation-read.input';
import { MarkConversationReadOutput } from './dtos/mark-conversation-read.output';
import { MessageAddedInput } from './dtos/message-added.input';
import { MessageAddedOutput } from './dtos/message-added.output';
import { MessageUnsentInput } from './dtos/message-unsent.input';
import { MessageUnsentOutput } from './dtos/message-unsent.output';
import { MessagesInput } from './dtos/messages.input';
import { MessagesOutput } from './dtos/messages.output';
import { SearchGifsInput } from './dtos/search-gifs.input';
import { SearchGifsOutput } from './dtos/search-gifs.output';
import { SendMessageInput } from './dtos/send-message.input';
import { SendMessageOutput } from './dtos/send-message.output';
import { SetTypingInput } from './dtos/set-typing.input';
import { SetTypingOutput } from './dtos/set-typing.output';
import { TrendingGifsInput } from './dtos/trending-gifs.input';
import { TrendingGifsOutput } from './dtos/trending-gifs.output';
import { TypingChangedInput } from './dtos/typing-changed.input';
import { TypingChangedOutput } from './dtos/typing-changed.output';
import { UnreadSummaryOutput } from './dtos/unread-summary.output';
import { UnsendMessageInput } from './dtos/unsend-message.input';
import { UnsendMessageOutput } from './dtos/unsend-message.output';
import { ChatError } from './chats.errors';
import { ChatAccessService } from './services/chat-access.service';
import { ChatMediaService } from './services/chat-media.service';
import { ChatMessagesService } from './services/chat-messages.service';
import { ChatPresenceService } from './services/chat-presence.service';
import { toChatMessage } from './utils/chats.util';
import { GifsService } from './services/gifs.service';
import {
  CHAT_TOPICS,
  type MessageAddedPayload,
  type ReadPayload,
  type TypingEventPayload,
} from './chats.events';

type SocketContext = { req?: { user?: { id?: string } } };

function recipientOf(payload: { recipientId?: string }, context: SocketContext): string | null {
  const userId = context?.req?.user?.id;
  return userId && payload?.recipientId === userId ? userId : null;
}

@Resolver(() => ChatMessage)
export class ChatsResolver {
  constructor(
    private readonly chats: ChatsService,
    private readonly chatAccess: ChatAccessService,
    private readonly chatMessages: ChatMessagesService,
    private readonly media: ChatMediaService,
    private readonly presence: ChatPresenceService,
    private readonly gifs: GifsService,
    private readonly pubsub: PubSubService,
  ) {}

  /** CHA-21..23: conversations with at least one message, latest first, 30 per page. */
  @MemberGuard()
  @Query(() => ConversationsOutput)
  conversations(@CurrentUser() user: MemberPrincipal, @Args('input') input: ConversationsInput) {
    return this.chats.conversations(user.id, input.first, input.after);
  }

  /** One open conversation; `NOT_FOUND` when closed, foreign or blocked (CHA-29). */
  @MemberGuard()
  @Query(() => ConversationOutput)
  async conversation(@CurrentUser() user: MemberPrincipal, @Args('input') input: ConversationInput) {
    return { conversation: await this.chats.conversation(user.id, input.conversationId) };
  }

  /** CHA-23, CHA-15: newest first; `before` for history, `after` to catch up on reconnect (both message ids). */
  @MemberGuard()
  @Query(() => MessagesOutput)
  messages(@CurrentUser() user: MemberPrincipal, @Args('input') input: MessagesInput) {
    return this.chats.messages(user.id, input.conversationId, input.first, input.before, input.after);
  }

  /** CHA-20: tab badges. */
  @MemberGuard()
  @Query(() => UnreadSummaryOutput)
  unreadSummary(@CurrentUser() user: MemberPrincipal) {
    return this.chats.unreadSummary(user.id);
  }

  /** CHA-50..54: 3 suggested openers, `[]` once the conversation has a message. */
  @MemberGuard()
  @Query(() => IcebreakersOutput)
  async icebreakers(@CurrentUser() user: MemberPrincipal, @Args('input') input: IcebreakersInput) {
    return { icebreakers: await this.chats.icebreakers(user.id, input.conversationId, input.locale) };
  }

  /** CHA-72: the provider's trending GIFs, `pg-13` or milder. */
  @MemberGuard()
  @Query(() => TrendingGifsOutput)
  trendingGifs(@Args('input') input: TrendingGifsInput) {
    return this.gifs.trending(input);
  }

  /** CHA-72: GIF search; an empty query is the trending list. Rate limited per member. */
  @MemberGuard()
  @Query(() => SearchGifsOutput)
  searchGifs(@CurrentUser() user: MemberPrincipal, @Args('input') input: SearchGifsInput) {
    return this.gifs.search(user.id, input);
  }

  /** CHA-82 step 1: presigned PUT for a private voice note. */
  @MemberGuard()
  @Mutation(() => CreateChatVoiceUploadOutput)
  createChatVoiceUpload(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: CreateChatVoiceUploadInput,
  ) {
    return this.media.createVoiceUpload(user.id, input);
  }

  /** CHA-90..92: own message, within 15 minutes; `UNSEND_EXPIRED` after. */
  @MemberGuard()
  @Mutation(() => UnsendMessageOutput)
  async unsendMessage(@CurrentUser() user: MemberPrincipal, @Args('input') input: UnsendMessageInput) {
    return { message: await this.chatMessages.unsendMessage(user.id, input.messageId) };
  }

  /** CHA-7 step 1: presigned PUT for a private chat photo. */
  @MemberGuard()
  @Mutation(() => CreateChatPhotoUploadOutput)
  createChatPhotoUpload(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: CreateChatPhotoUploadInput,
  ) {
    return this.media.createPhotoUpload(user.id, input);
  }

  /** CHA-5..9: text, photo, GIF or voice note; idempotent on `clientMessageId`; rate limited (CHA-30..32); `CONFIRM_REQUIRED` (CHA-60). */
  @MemberGuard()
  @Mutation(() => SendMessageOutput)
  async sendMessage(@CurrentUser() user: MemberPrincipal, @Args('input') input: SendMessageInput) {
    return { message: await this.chatMessages.sendMessage(user.id, input) };
  }

  /** CHA-17: only moves forward. */
  @MemberGuard()
  @Mutation(() => MarkConversationReadOutput)
  async markConversationRead(
    @CurrentUser() user: MemberPrincipal,
    @Args('input') input: MarkConversationReadInput,
  ) {
    return { receipt: await this.presence.markRead(user.id, input.conversationId, input.messageId) };
  }

  /** CHA-19: ephemeral, expires after 5 s without a refresh. */
  @MemberGuard()
  @Mutation(() => SetTypingOutput)
  async setTyping(@CurrentUser() user: MemberPrincipal, @Args('input') input: SetTypingInput) {
    return { ok: await this.presence.setTyping(user.id, input.conversationId, input.isTyping) };
  }

  /**
   * CHA-13: new messages in all the member's conversations, or one when
   * `input.conversationId` is given. Includes the member's own sends (other devices).
   */
  @MemberGuard()
  @Subscription(() => MessageAddedOutput, {
    async filter(
      this: ChatsResolver,
      payload: MessageAddedPayload,
      variables: { input?: MessageAddedInput },
      context: SocketContext,
    ) {
      const userId = recipientOf(payload, context);
      if (!userId) return false;
      if (variables.input?.conversationId && variables.input.conversationId !== payload.conversationId)
        return false;
      return this.chatAccess.canAccess(userId, payload.conversationId);
    },
    resolve: (payload: MessageAddedPayload) => ({ message: fromPayload(payload) }),
  })
  async messageAdded(@CurrentUser() user: MemberPrincipal, @Args('input') input: MessageAddedInput) {
    if (input.conversationId) await this.assertAccess(user.id, input.conversationId);
    return this.pubsub.asyncIterator(CHAT_TOPICS.messageAdded);
  }

  /** CHA-92: a message was unsent; the placeholder replaces it by id. Same filtering as `messageAdded`. */
  @MemberGuard()
  @Subscription(() => MessageUnsentOutput, {
    async filter(
      this: ChatsResolver,
      payload: MessageAddedPayload,
      variables: { input?: MessageUnsentInput },
      context: SocketContext,
    ) {
      const userId = recipientOf(payload, context);
      if (!userId) return false;
      if (variables.input?.conversationId && variables.input.conversationId !== payload.conversationId)
        return false;
      return this.chatAccess.canAccess(userId, payload.conversationId);
    },
    resolve: (payload: MessageAddedPayload) => ({ message: fromPayload(payload) }),
  })
  async messageUnsent(@CurrentUser() user: MemberPrincipal, @Args('input') input: MessageUnsentInput) {
    if (input.conversationId) await this.assertAccess(user.id, input.conversationId);
    return this.pubsub.asyncIterator(CHAT_TOPICS.messageUnsent);
  }

  /**
   * CHA-19: the other member's typing state in one conversation. While this
   * subscription is open the member counts as viewing the conversation, so
   * notifications skip the push (NTF-2).
   */
  @MemberGuard()
  @Subscription(() => TypingChangedOutput, {
    async filter(
      this: ChatsResolver,
      payload: TypingEventPayload,
      variables: { input?: TypingChangedInput },
      context: SocketContext,
    ) {
      const userId = recipientOf(payload, context);
      if (!userId || variables.input?.conversationId !== payload.conversationId) return false;
      return this.chatAccess.canAccess(userId, payload.conversationId);
    },
    resolve: (payload: TypingEventPayload) => ({
      conversationId: payload.conversationId,
      userId: payload.userId,
      isTyping: payload.isTyping,
    }),
  })
  async typingChanged(@CurrentUser() user: MemberPrincipal, @Args('input') input: TypingChangedInput) {
    await this.assertAccess(user.id, input.conversationId);
    return withPresence(this.pubsub.asyncIterator(CHAT_TOPICS.typing), (viewing) =>
      this.presence.markViewing(user.id, input.conversationId, viewing),
    );
  }

  /** CHA-17: read receipts in one conversation, the member's own included (other devices). */
  @MemberGuard()
  @Subscription(() => ConversationReadOutput, {
    async filter(
      this: ChatsResolver,
      payload: ReadPayload,
      variables: { input?: ConversationReadInput },
      context: SocketContext,
    ) {
      const userId = recipientOf(payload, context);
      if (!userId || variables.input?.conversationId !== payload.conversationId) return false;
      return this.chatAccess.canAccess(userId, payload.conversationId);
    },
    resolve: (payload: ReadPayload) => ({
      receipt: {
        ...payload.receipt,
        lastReadAt: payload.receipt.lastReadAt ? new Date(payload.receipt.lastReadAt) : null,
      } satisfies ConversationReadReceipt,
    }),
  })
  async conversationRead(@CurrentUser() user: MemberPrincipal, @Args('input') input: ConversationReadInput) {
    await this.assertAccess(user.id, input.conversationId);
    return this.pubsub.asyncIterator(CHAT_TOPICS.read);
  }

  /** Short-lived signed URL, null for text. */
  @ResolveField(() => String, { nullable: true })
  photoUrl(@Parent() message: ChatMessage) {
    return this.media.photoUrl(message);
  }

  /** CHA-82: short-lived signed URL of a voice note, null otherwise. */
  @ResolveField(() => String, { nullable: true })
  voiceUrl(@Parent() message: ChatMessage) {
    return this.media.voiceUrl(message);
  }

  /** CHA-29: subscribing to a conversation the member cannot reach is `NOT_FOUND`. */
  private async assertAccess(userId: string, conversationId: string): Promise<void> {
    if (!(await this.chatAccess.canAccess(userId, conversationId)))
      throw new ChatError(ChatErrorCode.NOT_FOUND);
  }
}

/** Dates arrive as ISO strings after the Redis round trip. */
function fromPayload(payload: MessageAddedPayload): ChatMessage {
  const { message } = payload;
  return toChatMessage(
    {
      ...message,
      createdAt: new Date(message.createdAt),
      unsentAt: message.unsentAt ? new Date(message.unsentAt) : null,
    },
    payload.recipientId,
    null,
  );
}

/** Keeps a presence marker alive while the subscription iterator is open, and clears it when it closes. */
function withPresence<T>(
  iterator: AsyncIterator<T>,
  mark: (viewing: boolean) => Promise<void>,
): AsyncIterableIterator<T> {
  void mark(true);
  const timer = setInterval(() => void mark(true), (CHAT_LIMITS.viewingTtlS * 1000) / 2);
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    void mark(false);
  };
  return {
    next: () => iterator.next(),
    return: async (value?: unknown) => {
      stop();
      return iterator.return ? iterator.return(value) : { done: true, value: value as T };
    },
    throw: async (error?: unknown) => {
      stop();
      if (iterator.throw) return iterator.throw(error);
      throw error;
    },
    [Symbol.asyncIterator]() {
      return this;
    },
  };
}
