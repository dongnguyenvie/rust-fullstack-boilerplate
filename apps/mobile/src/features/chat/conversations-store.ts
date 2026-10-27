import { useCallback } from 'react';
import { useClient, type Client } from 'urql';
import { readApiError, type ApiError } from '@/core/graphql';
import { ConversationsDocument, UnreadSummaryDocument } from '@/graphql';
import { onVideoCallsChanged } from '@/features/calls';
import { onMemberBlocked } from '@/features/safety';
import { createEmitter, createStore } from '@/core/store';
import type { Conversation, ChatMessage } from './types';

type ConversationsStatus = 'loading' | 'ready' | 'error';

type State = {
  items: Conversation[];
  nextCursor: string | null;
  status: ConversationsStatus;
  refreshing: boolean;
  loadingMore: boolean;
  /** The first load failed (`status: 'error'`). */
  error: ApiError | null;
  /** A refetch over rows on screen failed (ENG-100); the rows stay. */
  refreshError: ApiError | null;
  /** The next page failed; the rows stay and the list footer retries. */
  loadMoreError: ApiError | null;
  /** CHA-20: unread messages over open conversations, for the tab badge. */
  unreadMessages: number;
};

/** CHA-23: one page of the conversation list. */
const PAGE_SIZE = 30;

const store = createStore<State>({
  items: [],
  nextCursor: null,
  status: 'loading',
  refreshing: false,
  loadingMore: false,
  error: null,
  refreshError: null,
  loadMoreError: null,
  unreadMessages: 0,
});
let generation = 0;
/** The conversation on screen: its incoming messages are read at once, so they never count as unread. */
let active: string | null = null;

async function load(client: Client, reset: boolean, silent = false) {
  if (!reset && (store.get().loadingMore || !store.get().nextCursor)) return;
  const gen = reset ? ++generation : generation;
  if (reset)
    store.set(
      store.get().status === 'ready'
        ? { refreshing: !silent, refreshError: null }
        : { status: 'loading', error: null },
    );
  else store.set({ loadingMore: true, loadMoreError: null });
  const after = reset ? null : store.get().nextCursor;
  const { data, error } = await client
    .query(ConversationsDocument, { input: { first: PAGE_SIZE, after } }, { requestPolicy: 'network-only' })
    .toPromise();
  if (gen !== generation) return;
  if (!data) {
    const failure = readApiError(error);
    const idle = { refreshing: false, loadingMore: false };
    if (store.get().status !== 'ready') return store.set({ ...idle, status: 'error', error: failure });
    return store.set({ ...idle, ...(reset ? { refreshError: failure } : { loadMoreError: failure }) });
  }
  const page = data.conversations;
  const base = reset ? [] : store.get().items;
  const seen = new Set(base.map((c) => c.id));
  store.set({
    items: [...base, ...page.data.filter((c) => !seen.has(c.id))],
    nextCursor: page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null,
    status: 'ready',
    refreshing: false,
    loadingMore: false,
    error: null,
    refreshError: null,
    loadMoreError: null,
  });
}

export async function loadUnread(client: Client) {
  const { data } = await client
    .query(UnreadSummaryDocument, {}, { requestPolicy: 'network-only' })
    .toPromise();
  if (data) store.set({ unreadMessages: data.unreadSummary.messages });
}

/**
 * A message from `messageAdded` or my own send: moves its conversation to the top
 * (CHA-21) with the new preview. False when the conversation is not listed yet (its
 * first message), so the caller refetches the list.
 */
export function applyMessage(message: ChatMessage): boolean {
  const current = store.get().items.find((c) => c.id === message.conversationId);
  if (!current) return false;
  if (current.lastMessage && current.lastMessage.id >= message.id) return true;
  const unread = !message.mine && active !== message.conversationId;
  const updated: Conversation = {
    ...current,
    lastMessage: message,
    lastMessageAt: message.createdAt,
    unreadCount: current.unreadCount + (unread ? 1 : 0),
  };
  store.set({
    items: [updated, ...store.get().items.filter((c) => c.id !== current.id)],
    unreadMessages: store.get().unreadMessages + (unread ? 1 : 0),
  });
  return true;
}

/**
 * CHA-91, CHA-92: an unsent message. When it is the row's last message the preview turns
 * into "Message unsent". True when the row's unread count may have changed (theirs, while unread).
 */
export function applyUnsent(message: ChatMessage): boolean {
  const current = store.get().items.find((c) => c.id === message.conversationId);
  if (!current) return false;
  if (current.lastMessage?.id === message.id) {
    store.set({ items: store.get().items.map((c) => (c === current ? { ...c, lastMessage: message } : c)) });
  }
  return !message.mine && current.unreadCount > 0;
}

/** After `markConversationRead`: the row's count leaves the badge. */
export function markReadLocally(conversationId: string) {
  const current = store.get().items.find((c) => c.id === conversationId);
  if (!current || current.unreadCount === 0) return;
  store.set({
    items: store.get().items.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
    unreadMessages: Math.max(0, store.get().unreadMessages - current.unreadCount),
  });
}

const closed = createEmitter<[conversationId: string | null, matchId: string | null]>();

/**
 * Unmatch, block, ban or deletion (CHA-24..29): the row goes and an open chat screen
 * leaves. Either id is enough; the cause is never known here.
 */
export function closeConversation({
  conversationId = null,
  matchId = null,
}: {
  conversationId?: string | null;
  matchId?: string | null;
}) {
  const gone = store.get().items.find((c) => c.id === conversationId || c.matchId === matchId);
  if (gone) {
    store.set({
      items: store.get().items.filter((c) => c !== gone),
      unreadMessages: Math.max(0, store.get().unreadMessages - gone.unreadCount),
    });
  }
  closed.emit(gone?.id ?? conversationId, gone?.matchId ?? matchId);
}

export const onConversationClosed = closed.on;

// SAF-3, SAF-10: a blocked or reported member's conversation leaves the list at once; a block from
// a call knows only the conversation.
onMemberBlocked(({ matchId, conversationId }) => {
  if (!matchId && !conversationId) return;
  const listed = conversationId ? findConversation(conversationId) : undefined;
  closeConversation({ matchId: matchId ?? listed?.matchId ?? null, conversationId });
});

// CHA-101, CHA-102: a video-call switch heard by calls updates the list row.
onVideoCallsChanged((conversationId, videoCalls) => patchConversation(conversationId, { videoCalls }));

/** CHA-102: a switch change from `callEvents` or my own `setVideoCalls`. */
function patchConversation(conversationId: string, patch: Partial<Conversation>) {
  if (!store.get().items.some((c) => c.id === conversationId)) return;
  store.set({ items: store.get().items.map((c) => (c.id === conversationId ? { ...c, ...patch } : c)) });
}

export function findConversation(conversationId: string): Conversation | undefined {
  return store.get().items.find((c) => c.id === conversationId);
}

export function setActiveConversation(conversationId: string | null) {
  active = conversationId;
}

/** The conversation list (CHA-21..23), shared by the Chat tab, the Matches tab and the realtime listener. */
export function useConversations() {
  const client = useClient();
  const snapshot = store.use();
  const refresh = useCallback((silent = false) => load(client, true, silent), [client]);
  const loadMore = useCallback(() => load(client, false), [client]);
  return { ...snapshot, refresh, loadMore };
}
