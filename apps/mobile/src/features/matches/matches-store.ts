import { useCallback } from 'react';
import { useClient, type Client } from 'urql';
import { fireAndForget, readApiError, type ApiError } from '@/core/graphql';
import { MarkMatchSeenDocument, MatchesDocument } from '@/graphql';
import { onMemberBlocked } from '@/features/safety';
import { createStore } from '@/core/store';
import type { Match } from './types';

type MatchesStatus = 'loading' | 'ready' | 'error';

type State = {
  items: Match[];
  nextCursor: string | null;
  status: MatchesStatus;
  refreshing: boolean;
  loadingMore: boolean;
  /** The first load failed (`status: 'error'`). */
  error: ApiError | null;
  /** A refetch over rows on screen failed (ENG-100); the rows stay. */
  refreshError: ApiError | null;
  /** The next page failed; the rows stay and the list footer retries. */
  loadMoreError: ApiError | null;
};

/** MAT-22: one page of the match list. */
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
});
/** Bumped by every reset load, so a stale page never lands over a newer one. */
let generation = 0;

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
    .query(MatchesDocument, { input: { first: PAGE_SIZE, after } }, { requestPolicy: 'network-only' })
    .toPromise();
  if (gen !== generation) return;
  if (!data) {
    const failure = readApiError(error);
    const idle = { refreshing: false, loadingMore: false };
    if (store.get().status !== 'ready') return store.set({ ...idle, status: 'error', error: failure });
    return store.set({ ...idle, ...(reset ? { refreshError: failure } : { loadMoreError: failure }) });
  }
  const page = data.matches;
  const base = reset ? [] : store.get().items;
  const seen = new Set(base.map((m) => m.id));
  store.set({
    items: [...base, ...page.data.filter((m) => !seen.has(m.id))],
    nextCursor: page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null,
    status: 'ready',
    refreshing: false,
    loadingMore: false,
    error: null,
    refreshError: null,
    loadMoreError: null,
  });
}

/** A new match (swipe response, `matchCreated`): newest first, once. A swipe payload has no chat fields yet. */
export function addMatch(
  match: Omit<Match, 'isNew' | 'conversationId' | 'unreadCount' | 'lastMessage' | 'canExtend'> &
    Partial<Match>,
) {
  if (store.get().items.some((m) => m.id === match.id)) return;
  // My own swipe response carries no flag: I saw the modal at swipe time (MAT-12).
  store.set({
    items: [
      {
        conversationId: null,
        unreadCount: 0,
        lastMessage: null,
        ...match,
        isNew: match.isNew ?? false,
        canExtend: match.canExtend ?? !!match.expiresAt,
      },
      ...store.get().items,
    ],
  });
}

/** MAT-12: the "new" dot goes out at once; the server call is idempotent and fire-and-forget. */
export function markMatchSeen(client: Client, matchId: string) {
  const known = store.get().items.find((m) => m.id === matchId);
  if (known?.isNew)
    store.set({ items: store.get().items.map((m) => (m.id === matchId ? { ...m, isNew: false } : m)) });
  fireAndForget(
    client.mutation(MarkMatchSeenDocument, { input: { matchId } }).toPromise(),
    'the dot is already gone; the next open marks it again',
  );
}

/** Unmatch, or `matchRemoved` from the other side (MAT-31). */
export function removeMatch(matchId: string) {
  if (!store.get().items.some((m) => m.id === matchId)) return;
  store.set({ items: store.get().items.filter((m) => m.id !== matchId) });
}

/** MAT-64: an extend (mine, or seen on refetch) moves the expiry; the list ring follows at once. */
export function patchMatch(matchId: string, patch: Partial<Pick<Match, 'expiresAt' | 'canExtend'>>) {
  if (!store.get().items.some((m) => m.id === matchId)) return;
  store.set({ items: store.get().items.map((m) => (m.id === matchId ? { ...m, ...patch } : m)) });
}

export function findMatch(matchId: string): Match | undefined {
  return store.get().items.find((m) => m.id === matchId);
}

// SAF-3, SAF-10: a blocked or reported member leaves the list at once; a block from a call knows
// only the conversation, so the match is found by it.
onMemberBlocked(({ matchId, conversationId }) => {
  const id = matchId ?? store.get().items.find((m) => m.conversationId === conversationId)?.id;
  if (id) removeMatch(id);
});

/**
 * The match list (MAT-20..23), shared by the Matches tab, the match profile and the
 * realtime listener so an unmatch or a new match shows everywhere at once.
 */
export function useMatches() {
  const client = useClient();
  const snapshot = store.use();
  /** `silent`: a background refetch (tab focus, after an unmatch) without the pull-to-refresh spinner. */
  const refresh = useCallback((silent = false) => load(client, true, silent), [client]);
  const loadMore = useCallback(() => load(client, false), [client]);
  return { ...snapshot, refresh, loadMore };
}
