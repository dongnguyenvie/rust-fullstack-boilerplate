import { ChatErrorCode, MessageKind } from '@repo/core';
import { SUBSCRIPTION_OPTIONS_METADATA } from '@nestjs/graphql';
import { buildMessage, createPubSubFake, TEST_NOW, useFixedClock, useRealClock } from '@test/index';
import type { MemberPrincipal } from '@core/auth/principals';
import { CHAT_TOPICS } from './chats.events';
import { ChatError } from './chats.errors';
import { ChatsResolver } from './chats.resolver';
import { ChatsService } from './chats.service';
import { ChatAccessService } from './services/chat-access.service';
import { ChatMediaService } from './services/chat-media.service';
import { ChatMessagesService } from './services/chat-messages.service';
import { ChatPresenceService } from './services/chat-presence.service';
import { GifsService } from './services/gifs.service';

const ME = 'user-1';
const user = { id: ME } as MemberPrincipal;
const socket = (id?: string) => ({ req: { user: { id } } });

type Filter = (payload: unknown, variables: unknown, context: unknown) => boolean | Promise<boolean>;
type Resolve = (payload: unknown) => unknown;

/** The `filter` / `resolve` options a `@Subscription` was declared with, bound like Apollo binds them. */
function subscription(resolver: ChatsResolver, method: keyof ChatsResolver) {
  const options = Reflect.getMetadata(SUBSCRIPTION_OPTIONS_METADATA, ChatsResolver.prototype[method]) as {
    filter: Filter;
    resolve: Resolve;
  };
  return { filter: options.filter.bind(resolver), resolve: options.resolve.bind(resolver) };
}

describe('ChatsResolver', () => {
  let resolver: ChatsResolver;
  let pubsub: ReturnType<typeof createPubSubFake>;
  const chats = {
    canAccess: jest.fn(),
    sendMessage: jest.fn(),
    markRead: jest.fn(),
    setTyping: jest.fn(),
    unsendMessage: jest.fn(),
    conversation: jest.fn(),
    conversations: jest.fn(),
    messages: jest.fn(),
    icebreakers: jest.fn(),
    markViewing: jest.fn(),
    photoUrl: jest.fn(),
    voiceUrl: jest.fn(),
  };
  const gifs = { trending: jest.fn(), search: jest.fn() };

  beforeEach(() => {
    pubsub = createPubSubFake();
    chats.canAccess.mockResolvedValue(true);
    chats.markViewing.mockResolvedValue(undefined);
    // Built directly: the member guards would pull their own dependencies into a testing module.
    resolver = new ChatsResolver(
      chats as unknown as ChatsService,
      chats as unknown as ChatAccessService,
      chats as unknown as ChatMessagesService,
      chats as unknown as ChatMediaService,
      chats as unknown as ChatPresenceService,
      gifs as unknown as GifsService,
      pubsub,
    );
  });

  afterEach(useRealClock);

  describe('operations delegate with the signed-in member', () => {
    it('sendMessage, markConversationRead, setTyping and unsendMessage wrap their payloads', async () => {
      chats.sendMessage.mockResolvedValue({ id: 'm1' });
      chats.markRead.mockResolvedValue({ lastReadMessageId: 'm1' });
      chats.setTyping.mockResolvedValue(true);
      chats.unsendMessage.mockResolvedValue({ id: 'm1', unsentAt: TEST_NOW });
      const input = { conversationId: 'c1', clientMessageId: 'x', text: 'hi' };
      await expect(resolver.sendMessage(user, input as never)).resolves.toEqual({ message: { id: 'm1' } });
      expect(chats.sendMessage).toHaveBeenCalledWith(ME, input);
      await expect(
        resolver.markConversationRead(user, { conversationId: 'c1', messageId: 'm1' }),
      ).resolves.toEqual({
        receipt: { lastReadMessageId: 'm1' },
      });
      await expect(resolver.setTyping(user, { conversationId: 'c1', isTyping: true })).resolves.toEqual({
        ok: true,
      });
      await expect(resolver.unsendMessage(user, { messageId: 'm1' })).resolves.toEqual({
        message: { id: 'm1', unsentAt: TEST_NOW },
      });
    });

    it('queries pass their paging arguments through', async () => {
      resolver.conversations(user, { first: 10, after: 'cur' } as never);
      expect(chats.conversations).toHaveBeenCalledWith(ME, 10, 'cur');
      resolver.messages(user, { conversationId: 'c1', first: 5, before: 'm9', after: null } as never);
      expect(chats.messages).toHaveBeenCalledWith(ME, 'c1', 5, 'm9', null);
      resolver.searchGifs(user, { query: 'cat' } as never);
      expect(gifs.search).toHaveBeenCalledWith(ME, { query: 'cat' });
    });
  });

  describe('subscribing (CHA-13, CHA-29)', () => {
    it('messageAdded without a conversation listens to all the member’s conversations', async () => {
      await resolver.messageAdded(user, {});
      expect(chats.canAccess).not.toHaveBeenCalled();
      expect(pubsub.asyncIterator).toHaveBeenCalledWith(CHAT_TOPICS.messageAdded);
    });

    it.each(['messageAdded', 'messageUnsent', 'typingChanged', 'conversationRead'] as const)(
      'CHA-29: %s on a conversation the member cannot reach is NOT_FOUND',
      async (method) => {
        chats.canAccess.mockResolvedValue(false);
        const error = await (
          resolver[method] as (u: MemberPrincipal, i: { conversationId: string }) => Promise<unknown>
        )(user, {
          conversationId: 'c1',
        }).catch((e: unknown) => e);
        expect(error).toBeInstanceOf(ChatError);
        expect((error as ChatError).code).toBe(ChatErrorCode.NOT_FOUND);
        expect(pubsub.asyncIterator).not.toHaveBeenCalled();
      },
    );

    it('CHA-16: typingChanged marks the member as viewing while open, refreshes it, and clears it on close', async () => {
      useFixedClock();
      const iterator = await resolver.typingChanged(user, { conversationId: 'c1' });
      expect(chats.markViewing).toHaveBeenLastCalledWith(ME, 'c1', true);
      jest.advanceTimersByTime(30_000);
      expect(chats.markViewing).toHaveBeenCalledTimes(2);
      await iterator.return!();
      expect(chats.markViewing).toHaveBeenLastCalledWith(ME, 'c1', false);
      jest.advanceTimersByTime(60_000);
      expect(chats.markViewing).toHaveBeenCalledTimes(3);
    });
  });

  describe('subscription filters (CHA-13, variables.input)', () => {
    const payload = {
      recipientId: ME,
      conversationId: 'c1',
      message: buildMessage({ conversationId: 'c1' }),
    };

    it.each(['messageAdded', 'messageUnsent'] as const)(
      '%s: delivers to the recipient for any or the matching conversation',
      async (method) => {
        const { filter } = subscription(resolver, method);
        expect(await filter(payload, { input: {} }, socket(ME))).toBe(true);
        expect(await filter(payload, {}, socket(ME))).toBe(true);
        expect(await filter(payload, { input: { conversationId: 'c1' } }, socket(ME))).toBe(true);
        expect(chats.canAccess).toHaveBeenCalledWith(ME, 'c1');
      },
    );

    it.each(['messageAdded', 'messageUnsent'] as const)(
      '%s: drops other recipients, other conversations and lost access',
      async (method) => {
        const { filter } = subscription(resolver, method);
        expect(await filter(payload, { input: {} }, socket('user-2'))).toBe(false);
        expect(await filter(payload, { input: {} }, socket())).toBe(false);
        expect(await filter(payload, { input: {} }, {})).toBe(false);
        expect(await filter(payload, { input: { conversationId: 'c2' } }, socket(ME))).toBe(false);
        chats.canAccess.mockResolvedValue(false);
        expect(await filter(payload, { input: {} }, socket(ME))).toBe(false);
      },
    );

    it.each(['typingChanged', 'conversationRead'] as const)(
      '%s: only the recipient, only the subscribed conversation',
      async (method) => {
        const { filter } = subscription(resolver, method);
        const event = { recipientId: ME, conversationId: 'c1' };
        expect(await filter(event, { input: { conversationId: 'c1' } }, socket(ME))).toBe(true);
        expect(await filter(event, { input: { conversationId: 'c2' } }, socket(ME))).toBe(false);
        expect(await filter(event, {}, socket(ME))).toBe(false);
        expect(await filter(event, { input: { conversationId: 'c1' } }, socket('user-2'))).toBe(false);
        chats.canAccess.mockResolvedValue(false);
        expect(await filter(event, { input: { conversationId: 'c1' } }, socket(ME))).toBe(false);
      },
    );

    it('messageAdded: revives dates after the Redis round trip and renders it for the recipient', () => {
      const { resolve } = subscription(resolver, 'messageAdded');
      const message = buildMessage({ conversationId: 'c1', senderId: ME, kind: MessageKind.TEXT });
      const wire = JSON.parse(JSON.stringify({ recipientId: ME, conversationId: 'c1', message }));
      expect(resolve(wire)).toMatchObject({ message: { id: message.id, mine: true, createdAt: TEST_NOW } });
    });

    it('messageUnsent: the placeholder keeps unsentAt as a date', () => {
      const { resolve } = subscription(resolver, 'messageUnsent');
      const message = buildMessage({ senderId: 'user-2', unsentAt: TEST_NOW });
      const wire = JSON.parse(JSON.stringify({ recipientId: ME, conversationId: 'c1', message }));
      expect(resolve(wire)).toMatchObject({ message: { text: null, unsentAt: TEST_NOW, mine: false } });
    });

    it('conversationRead: revives lastReadAt', () => {
      const { resolve } = subscription(resolver, 'conversationRead');
      const receipt = {
        conversationId: 'c1',
        userId: 'user-2',
        lastReadMessageId: 'm1',
        lastReadAt: TEST_NOW.toISOString(),
      };
      expect(resolve({ recipientId: ME, conversationId: 'c1', receipt })).toEqual({
        receipt: { ...receipt, lastReadAt: TEST_NOW },
      });
      expect(
        resolve({ recipientId: ME, conversationId: 'c1', receipt: { ...receipt, lastReadAt: null } }),
      ).toMatchObject({
        receipt: { lastReadAt: null },
      });
    });

    it('typingChanged: exposes only the typing fields', () => {
      const { resolve } = subscription(resolver, 'typingChanged');
      expect(resolve({ recipientId: ME, conversationId: 'c1', userId: 'user-2', isTyping: true })).toEqual({
        conversationId: 'c1',
        userId: 'user-2',
        isTyping: true,
      });
    });
  });
});
