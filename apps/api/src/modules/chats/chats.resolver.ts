import { ParseUUIDPipe } from '@nestjs/common';
import { Args, ID, Int, Mutation, Parent, Query, ResolveField, Resolver, Subscription } from '@nestjs/graphql';
import { ChatErrorCode } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PubSubService } from '@core/graphql/pubsub.service';
import { MemberGuard } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import { CHAT_LIMITS } from './chats.constants';
import { ChatsService, toChatMessage } from './chats.service';
import {
  ChatConversation,
  ChatMessage,
  ChatMediaUpload,
  ConversationPage,
  ConversationReadReceipt,
  CreateChatPhotoUploadInput,
  CreateChatVoiceUploadInput,
  GifPage,
  Icebreaker,
  MessagePage,
  SendMessageInput,
  TypingEvent,
  UnreadSummary,
} from './dtos/chat.dto';
import { ChatError } from './chats.errors';
import { GifsService } from './services/gifs.service';
import {
  CHAT_TOPICS,
  type MessageAddedPayload,
  type ReadPayload,
  type TypingEventPayload,
} from './services/chat-realtime.service';

type SocketContext = { req?: { user?: { id?: string } } };

function recipientOf(payload: { recipientId?: string }, context: SocketContext): string | null {
  const userId = context?.req?.user?.id;
  return userId && payload?.recipientId === userId ? userId : null;
}

@Resolver(() => ChatMessage)
export class ChatsResolver {
  constructor(
    private readonly chats: ChatsService,
    private readonly gifs: GifsService,
    private readonly pubsub: PubSubService,
  ) {}

  /** CHA-21..23: conversations with at least one message, latest first, 30 per page. */
  @MemberGuard()
  @Query(() => ConversationPage)
  conversations(
    @CurrentUser() user: MemberPrincipal,
    @Args('first', { type: () => Int, nullable: true }) first?: number,
    @Args('after', { type: () => String, nullable: true }) after?: string,
  ) {
    return this.chats.conversations(user.id, first, after);
  }

  /** One open conversation; `NOT_FOUND` when closed, foreign or blocked (CHA-29). */
  @MemberGuard()
  @Query(() => ChatConversation)
  conversation(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID }, ParseUUIDPipe) conversationId: string,
  ) {
    return this.chats.conversation(user.id, conversationId);
  }

  /** CHA-23, CHA-15: newest first; `before` for history, `after` to catch up on reconnect. */
  @MemberGuard()
  @Query(() => MessagePage)
  messages(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID }, ParseUUIDPipe) conversationId: string,
    @Args('first', { type: () => Int, nullable: true }) first?: number,
    @Args('before', { type: () => ID, nullable: true }, new ParseUUIDPipe({ optional: true })) before?: string,
    @Args('after', { type: () => ID, nullable: true }, new ParseUUIDPipe({ optional: true })) after?: string,
  ) {
    return this.chats.messages(user.id, conversationId, first, before, after);
  }

  /** CHA-20: tab badges. */
  @MemberGuard()
  @Query(() => UnreadSummary)
  unreadSummary(@CurrentUser() user: MemberPrincipal) {
    return this.chats.unreadSummary(user.id);
  }

  /** CHA-50..54: 3 suggested openers, `[]` once the conversation has a message. */
  @MemberGuard()
  @Query(() => [Icebreaker])
  icebreakers(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID }, ParseUUIDPipe) conversationId: string,
    @Args('locale', { type: () => String, nullable: true }) locale?: string,
  ) {
    return this.chats.icebreakers(user.id, conversationId, locale);
  }

  /** CHA-72: the provider's trending GIFs, `pg-13` or milder. */
  @MemberGuard()
  @Query(() => GifPage)
  trendingGifs(
    @Args('first', { type: () => Int, nullable: true }) first?: number,
    @Args('offset', { type: () => Int, nullable: true }) offset?: number,
  ) {
    return this.gifs.trending(first, offset);
  }

  /** CHA-72: GIF search; an empty query is the trending list. Rate limited per member. */
  @MemberGuard()
  @Query(() => GifPage)
  searchGifs(
    @CurrentUser() user: MemberPrincipal,
    @Args('query') query: string,
    @Args('first', { type: () => Int, nullable: true }) first?: number,
    @Args('offset', { type: () => Int, nullable: true }) offset?: number,
    @Args('locale', { type: () => String, nullable: true }) locale?: string,
  ) {
    return this.gifs.search(user.id, query, first, offset, locale);
  }

  /** CHA-82 step 1: presigned PUT for a private voice note. */
  @MemberGuard()
  @Mutation(() => ChatMediaUpload)
  createChatVoiceUpload(@CurrentUser() user: MemberPrincipal, @Args('input') input: CreateChatVoiceUploadInput) {
    return this.chats.createVoiceUpload(user.id, input);
  }

  /** CHA-90..92: own message, within 15 minutes; `UNSEND_EXPIRED` after. */
  @MemberGuard()
  @Mutation(() => ChatMessage)
  unsendMessage(
    @CurrentUser() user: MemberPrincipal,
    @Args('messageId', { type: () => ID }, ParseUUIDPipe) messageId: string,
  ) {
    return this.chats.unsendMessage(user.id, messageId);
  }

  /** CHA-7 step 1: presigned PUT for a private chat photo. */
  @MemberGuard()
  @Mutation(() => ChatMediaUpload)
  createChatPhotoUpload(@CurrentUser() user: MemberPrincipal, @Args('input') input: CreateChatPhotoUploadInput) {
    return this.chats.createPhotoUpload(user.id, input);
  }

  /** CHA-5..9: text, photo, GIF or voice note; idempotent on `clientMessageId`; rate limited (CHA-30..32); `CONFIRM_REQUIRED` (CHA-60). */
  @MemberGuard()
  @Mutation(() => ChatMessage)
  sendMessage(@CurrentUser() user: MemberPrincipal, @Args('input') input: SendMessageInput) {
    return this.chats.sendMessage(user.id, input);
  }

  /** CHA-17: only moves forward. */
  @MemberGuard()
  @Mutation(() => ConversationReadReceipt)
  markConversationRead(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID }, ParseUUIDPipe) conversationId: string,
    @Args('messageId', { type: () => ID }, ParseUUIDPipe) messageId: string,
  ) {
    return this.chats.markRead(user.id, conversationId, messageId);
  }

  /** CHA-19: ephemeral, expires after 5 s without a refresh. */
  @MemberGuard()
  @Mutation(() => Boolean)
  setTyping(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID }, ParseUUIDPipe) conversationId: string,
    @Args('isTyping') isTyping: boolean,
  ) {
    return this.chats.setTyping(user.id, conversationId, isTyping);
  }

  /**
   * CHA-13: new messages in all the member's conversations, or one when
   * `conversationId` is given. Includes the member's own sends (other devices).
   */
  @MemberGuard()
  @Subscription(() => ChatMessage, {
    async filter(this: ChatsResolver, payload: MessageAddedPayload, variables: { conversationId?: string }, context: SocketContext) {
      const userId = recipientOf(payload, context);
      if (!userId) return false;
      if (variables.conversationId && variables.conversationId !== payload.conversationId) return false;
      return this.chats.canAccess(userId, payload.conversationId);
    },
    resolve: (payload: MessageAddedPayload) => fromPayload(payload),
  })
  async messageAdded(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID, nullable: true }, new ParseUUIDPipe({ optional: true })) conversationId?: string,
  ) {
    if (conversationId) await this.assertAccess(user.id, conversationId);
    return this.pubsub.asyncIterator(CHAT_TOPICS.messageAdded);
  }

  /** CHA-92: a message was unsent; the placeholder replaces it by id. Same filtering as `messageAdded`. */
  @MemberGuard()
  @Subscription(() => ChatMessage, {
    async filter(this: ChatsResolver, payload: MessageAddedPayload, variables: { conversationId?: string }, context: SocketContext) {
      const userId = recipientOf(payload, context);
      if (!userId) return false;
      if (variables.conversationId && variables.conversationId !== payload.conversationId) return false;
      return this.chats.canAccess(userId, payload.conversationId);
    },
    resolve: (payload: MessageAddedPayload) => fromPayload(payload),
  })
  async messageUnsent(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID, nullable: true }, new ParseUUIDPipe({ optional: true })) conversationId?: string,
  ) {
    if (conversationId) await this.assertAccess(user.id, conversationId);
    return this.pubsub.asyncIterator(CHAT_TOPICS.messageUnsent);
  }

  /**
   * CHA-19: the other member's typing state in one conversation. While this
   * subscription is open the member counts as viewing the conversation, so
   * notifications skip the push (NTF-2).
   */
  @MemberGuard()
  @Subscription(() => TypingEvent, {
    async filter(this: ChatsResolver, payload: TypingEventPayload, variables: { conversationId: string }, context: SocketContext) {
      const userId = recipientOf(payload, context);
      if (!userId || variables.conversationId !== payload.conversationId) return false;
      return this.chats.canAccess(userId, payload.conversationId);
    },
    resolve: (payload: TypingEventPayload) => ({
      conversationId: payload.conversationId,
      userId: payload.userId,
      isTyping: payload.isTyping,
    }),
  })
  async typingChanged(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID }, ParseUUIDPipe) conversationId: string,
  ) {
    await this.assertAccess(user.id, conversationId);
    return withPresence(this.pubsub.asyncIterator(CHAT_TOPICS.typing), (viewing) =>
      this.chats.markViewing(user.id, conversationId, viewing),
    );
  }

  /** CHA-17: read receipts in one conversation, the member's own included (other devices). */
  @MemberGuard()
  @Subscription(() => ConversationReadReceipt, {
    async filter(this: ChatsResolver, payload: ReadPayload, variables: { conversationId: string }, context: SocketContext) {
      const userId = recipientOf(payload, context);
      if (!userId || variables.conversationId !== payload.conversationId) return false;
      return this.chats.canAccess(userId, payload.conversationId);
    },
    resolve: (payload: ReadPayload) => ({
      ...payload.receipt,
      lastReadAt: payload.receipt.lastReadAt ? new Date(payload.receipt.lastReadAt) : null,
    }),
  })
  async conversationRead(
    @CurrentUser() user: MemberPrincipal,
    @Args('conversationId', { type: () => ID }, ParseUUIDPipe) conversationId: string,
  ) {
    await this.assertAccess(user.id, conversationId);
    return this.pubsub.asyncIterator(CHAT_TOPICS.read);
  }

  /** Short-lived signed URL, null for text. */
  @ResolveField(() => String, { nullable: true })
  photoUrl(@Parent() message: ChatMessage) {
    return this.chats.photoUrl(message);
  }

  /** CHA-82: short-lived signed URL of a voice note, null otherwise. */
  @ResolveField(() => String, { nullable: true })
  voiceUrl(@Parent() message: ChatMessage) {
    return this.chats.voiceUrl(message);
  }

  /** CHA-29: subscribing to a conversation the member cannot reach is `NOT_FOUND`. */
  private async assertAccess(userId: string, conversationId: string): Promise<void> {
    if (!(await this.chats.canAccess(userId, conversationId))) throw new ChatError(ChatErrorCode.NOT_FOUND);
  }
}

/** Dates arrive as ISO strings after the Redis round trip. */
function fromPayload(payload: MessageAddedPayload): ChatMessage {
  const { message } = payload;
  return toChatMessage(
    { ...message, createdAt: new Date(message.createdAt), unsentAt: message.unsentAt ? new Date(message.unsentAt) : null },
    payload.recipientId,
    null,
  );
}

/** Keeps a presence marker alive while the subscription iterator is open, and clears it when it closes. */
function withPresence<T>(iterator: AsyncIterator<T>, mark: (viewing: boolean) => Promise<void>): AsyncIterableIterator<T> {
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
