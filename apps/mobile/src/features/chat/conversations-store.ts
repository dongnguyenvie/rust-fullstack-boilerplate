import { useCallback, useSyncExternalStore } from 'react';
import { useClient, type Client } from 'urql';
import type { ChatMessageFieldsFragment, ConversationFieldsFragment } from '@/graphql/graphql';
import { ConversationsQuery, UnreadSummaryQuery } from './chat.graphql';

export type Conversation = ConversationFieldsFragment;
export type ChatMessage = ChatMessageFieldsFragment;
export type ConversationsStatus = 'loading' | 'ready' | 'error';

type State = {
  items: Conversation[];
  nextCursor: string | null;
  status: ConversationsStatus;
  refreshing: boolean;
  loadingMore: boolean;
  /** CHA-20: unread messages over open conversations, for the tab badge. */
  unreadMessages: number;
};

/** CHA-23: one page of the conversation list. */
const PAGE_SIZE = 30;

let state: State = { items: [], nextCursor: null, status: 'loading', refreshing: false, loadingMore: false, unreadMessages: 0 };
const listeners = new Set<() => void>();
let generation = 0;
/** The conversation on screen: its incoming messages are read at once, so they never count as unread. */
let active: string | null = null;

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

async function load(client: Client, reset: boolean, silent = false) {
  if (!reset && (state.loadingMore || !state.nextCursor)) return;
  const gen = reset ? ++generation : generation;
  if (reset) set(state.status === 'ready' ? { refreshing: !silent } : { status: 'loading' });
  else set({ loadingMore: true });
  const after = reset ? null : state.nextCursor;
  const { data } = await client.query(ConversationsQuery, { first: PAGE_SIZE, after }, { requestPolicy: 'network-only' }).toPromise();
  if (gen !== generation) return;
  if (!data) return set({ status: state.status === 'ready' ? 'ready' : 'error', refreshing: false, loadingMore: false });
  const page = data.conversations;
  const base = reset ? [] : state.items;
  const seen = new Set(base.map((c) => c.id));
  set({
    items: [...base, ...page.data.filter((c) => !seen.has(c.id))],
    nextCursor: page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null,
    status: 'ready',
    refreshing: false,
    loadingMore: false,
  });
}

export async function loadUnread(client: Client) {
  const { data } = await client.query(UnreadSummaryQuery, {}, { requestPolicy: 'network-only' }).toPromise();
  if (data) set({ unreadMessages: data.unreadSummary.messages });
}

/**
 * A message from `messageAdded` or my own send: moves its conversation to the top
 * (CHA-21) with the new preview. False when the conversation is not listed yet (its
 * first message), so the caller refetches the list.
 */
export function applyMessage(message: ChatMessage): boolean {
  const current = state.items.find((c) => c.id === message.conversationId);
  if (!current) return false;
  if (current.lastMessage && current.lastMessage.id >= message.id) return true;
  const unread = !message.mine && active !== message.conversationId;
  const updated: Conversation = {
    ...current,
    lastMessage: message,
    lastMessageAt: message.createdAt,
    unreadCount: current.unreadCount + (unread ? 1 : 0),
  };
  set({
    items: [updated, ...state.items.filter((c) => c.id !== current.id)],
    unreadMessages: state.unreadMessages + (unread ? 1 : 0),
  });
  return true;
}

/**
 * CHA-91, CHA-92: an unsent message. When it is the row's last message the preview turns
 * into "Message unsent". True when the row's unread count may have changed (theirs, while unread).
 */
export function applyUnsent(message: ChatMessage): boolean {
  const current = state.items.find((c) => c.id === message.conversationId);
  if (!current) return false;
  if (current.lastMessage?.id === message.id) {
    set({ items: state.items.map((c) => (c === current ? { ...c, lastMessage: message } : c)) });
  }
  return !message.mine && current.unreadCount > 0;
}

/** After `markConversationRead`: the row's count leaves the badge. */
export function markReadLocally(conversationId: string) {
  const current = state.items.find((c) => c.id === conversationId);
  if (!current || current.unreadCount === 0) return;
  set({
    items: state.items.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)),
    unreadMessages: Math.max(0, state.unreadMessages - current.unreadCount),
  });
}

const closedListeners = new Set<(conversationId: string | null, matchId: string | null) => void>();

/**
 * Unmatch, block, ban or deletion (CHA-24..29): the row goes and an open chat screen
 * leaves. Either id is enough; the cause is never known here.
 */
export function closeConversation({ conversationId = null, matchId = null }: { conversationId?: string | null; matchId?: string | null }) {
  const gone = state.items.find((c) => c.id === conversationId || c.matchId === matchId);
  if (gone) {
    set({
      items: state.items.filter((c) => c !== gone),
      unreadMessages: Math.max(0, state.unreadMessages - gone.unreadCount),
    });
  }
  closedListeners.forEach((l) => l(gone?.id ?? conversationId, gone?.matchId ?? matchId));
}

export function onConversationClosed(listener: (conversationId: string | null, matchId: string | null) => void) {
  closedListeners.add(listener);
  return () => void closedListeners.delete(listener);
}

/** CHA-102: a switch change from `callEvents` or my own `setVideoCalls`. */
export function patchConversation(conversationId: string, patch: Partial<Conversation>) {
  if (!state.items.some((c) => c.id === conversationId)) return;
  set({ items: state.items.map((c) => (c.id === conversationId ? { ...c, ...patch } : c)) });
}

export function findConversation(conversationId: string): Conversation | undefined {
  return state.items.find((c) => c.id === conversationId);
}

export function setActiveConversation(conversationId: string | null) {
  active = conversationId;
}

/** The conversation list (CHA-21..23), shared by the Chat tab, the Matches tab and the realtime listener. */
export function useConversations() {
  const client = useClient();
  const snapshot = useSyncExternalStore(subscribe, () => state);
  const refresh = useCallback((silent = false) => load(client, true, silent), [client]);
  const loadMore = useCallback(() => load(client, false), [client]);
  return { ...snapshot, refresh, loadMore };
}
