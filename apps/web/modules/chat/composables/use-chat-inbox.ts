import { getActiveClient, type Client } from 'villus';
import {
  ConversationsDocument,
  UnreadSummaryDocument,
  type ConversationsQuery,
  type UnreadSummaryQuery,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/modules/graphql/graphql-errors';
import { CONVERSATIONS_PAGE, countLabel, type ChatConversationItem, type ChatMessageItem } from '../chat-types';

type ChatEvent =
  | { type: 'message'; message: ChatMessageItem }
  | { type: 'unsent'; message: ChatMessageItem }
  | { type: 'videoCalls'; conversationId: string; videoCalls: ChatConversationItem['videoCalls'] }
  | { type: 'resync' };

/** The open conversation screens, told about every live message and every reconnect. */
const listeners = new Set<(event: ChatEvent) => void>();

/** Subscribes a conversation screen to chat events; returns the unsubscribe. */
export function onChatEvent(listener: (event: ChatEvent) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitChatEvent(event: ChatEvent) {
  for (const listener of listeners) listener(event);
}

/**
 * The member's conversation list (CHA-21..23) and unread badge (CHA-20),
 * shared by the chat pages, the matches page and sidebar, the nav and the
 * tab title. One `messageAdded` subscription for all conversations
 * (`ChatListener` in the app layout) keeps it live; it is refetched on
 * reconnect, tab focus and every match change, since no event is assumed
 * delivered (CHA-15).
 */
export function useChatInbox() {
  // The client installed by the graphql plugin; also usable from event callbacks.
  const client = getActiveClient() as Client;
  const items = useState<ChatConversationItem[]>('chat-conversations', () => []);
  const cursor = useState<string | null>('chat-conversations-cursor', () => null);
  const status = useState<'loading' | 'ready' | 'error'>('chat-conversations-status', () => 'loading');
  const loadingMore = useState<boolean>('chat-conversations-loading-more', () => false);
  /** ENG-100: a failed page or refetch keeps the rows on screen and says so. */
  const loadMoreError = useState<ApiFailure | null>('chat-conversations-load-more-error', () => null);
  const refreshError = useState<ApiFailure | null>('chat-conversations-refresh-error', () => null);
  const unread = useState<UnreadSummaryQuery['unreadSummary']>('chat-unread', () => ({ conversations: 0, messages: 0 }));
  /** The conversation on screen, whose new messages are read rather than counted. */
  const activeId = useState<string | null>('chat-active', () => null);
  /** The open conversation as loaded, so the list can show it before its first message (CHA-21). */
  const opened = useState<ChatConversationItem | null>('chat-opened', () => null);

  async function load() {
    if (!items.value.length) status.value = 'loading';
    const { data, error } = await client.executeQuery<ConversationsQuery>({
      query: ConversationsDocument,
      variables: { input: { first: CONVERSATIONS_PAGE, after: null } },
      cachePolicy: 'network-only',
    });
    void loadUnread();
    if (error || !data) {
      if (!items.value.length) status.value = 'error';
      else refreshError.value = operationFailure(error);
      return;
    }
    refreshError.value = null;
    // A refetch starts over from the first page; older pages load again on demand.
    items.value = data.conversations.data;
    cursor.value = data.conversations.pageInfo.hasNextPage ? (data.conversations.pageInfo.endCursor ?? null) : null;
    status.value = 'ready';
  }

  async function loadMore() {
    if (!cursor.value || loadingMore.value) return;
    loadingMore.value = true;
    loadMoreError.value = null;
    const { data, error } = await client.executeQuery<ConversationsQuery>({
      query: ConversationsDocument,
      variables: { input: { first: CONVERSATIONS_PAGE, after: cursor.value } },
      cachePolicy: 'network-only',
    });
    loadingMore.value = false;
    if (!data) {
      loadMoreError.value = operationFailure(error);
      return;
    }
    const held = new Set(items.value.map((item) => item.id));
    items.value = [...items.value, ...data.conversations.data.filter((item) => !held.has(item.id))];
    cursor.value = data.conversations.pageInfo.hasNextPage ? (data.conversations.pageInfo.endCursor ?? null) : null;
  }

  async function loadUnread() {
    const { data } = await client.executeQuery<UnreadSummaryQuery>({ query: UnreadSummaryDocument, cachePolicy: 'network-only' });
    if (data) unread.value = data.unreadSummary;
  }

  /**
   * A live message: its conversation moves to the top with the new preview,
   * and counts as unread unless it is mine or on screen. A conversation not
   * in the list yet (its first message, CHA-3) means a refetch, and the
   * match leaves the new-matches strip.
   */
  function applyMessage(message: ChatMessageItem): { known: boolean } {
    const current = items.value.find((item) => item.id === message.conversationId);
    if (!current) return { known: false };
    const onScreen =
      activeId.value === message.conversationId && document.visibilityState === 'visible' && document.hasFocus();
    const counts = !message.mine && !onScreen;
    const sameMessage = current.lastMessage?.id === message.id;
    const updated: ChatConversationItem = {
      ...current,
      lastMessage: message,
      lastMessageAt: message.createdAt,
      unreadCount: counts && !sameMessage ? current.unreadCount + 1 : current.unreadCount,
    };
    items.value = [updated, ...items.value.filter((item) => item.id !== message.conversationId)];
    if (counts && !sameMessage) {
      unread.value = {
        conversations: unread.value.conversations + (current.unreadCount ? 0 : 1),
        messages: unread.value.messages + 1,
      };
    }
    return { known: true };
  }

  /**
   * CHA-91, CHA-92: an unsent message. As the last message it previews as
   * "Message unsent"; one from the other member no longer counts as unread,
   * so the counts are refetched.
   */
  function applyUnsent(message: ChatMessageItem) {
    const current = items.value.find((item) => item.id === message.conversationId);
    if (current?.lastMessage?.id === message.id) {
      items.value = items.value.map((item) => (item.id === message.conversationId ? { ...item, lastMessage: message } : item));
    }
    if (!message.mine && current?.unreadCount) void load();
  }

  /**
   * CHA-101, CHA-102: the video call switches changed (mine from `setVideoCalls`,
   * either from `callChanged`): the list row and the open conversation follow.
   */
  function applyVideoCalls(conversationId: string, videoCalls: ChatConversationItem['videoCalls']) {
    if (items.value.some((item) => item.id === conversationId)) {
      items.value = items.value.map((item) => (item.id === conversationId ? { ...item, videoCalls } : item));
    }
    emitChatEvent({ type: 'videoCalls', conversationId, videoCalls });
  }

  /** After `markConversationRead`: nothing left unread in it. */
  function markedRead(conversationId: string) {
    const current = items.value.find((item) => item.id === conversationId);
    if (current?.unreadCount) {
      items.value = items.value.map((item) => (item.id === conversationId ? { ...item, unreadCount: 0 } : item));
    }
    void loadUnread();
  }

  /** CHA-24..29: a closed conversation leaves the list without a word. */
  function remove(conversationId: string) {
    items.value = items.value.filter((item) => item.id !== conversationId);
    if (opened.value?.id === conversationId) opened.value = null;
    void loadUnread();
  }

  return {
    items,
    status,
    loadingMore,
    loadMoreError,
    refreshError,
    hasMore: computed(() => !!cursor.value),
    unread,
    unreadLabel: computed(() => (unread.value.messages ? countLabel(unread.value.messages) : null)),
    activeId,
    opened,
    load,
    loadMore,
    loadUnread,
    applyMessage,
    applyUnsent,
    applyVideoCalls,
    markedRead,
    remove,
  };
}
