import { useCallback, useSyncExternalStore } from 'react';
import { useClient, type Client } from 'urql';
import type { MatchFieldsFragment } from '@/graphql/graphql';
import { MarkMatchSeenMutation, MatchesQuery } from './matches.graphql';

export type Match = MatchFieldsFragment;
export type MatchesStatus = 'loading' | 'ready' | 'error';

type State = {
  items: Match[];
  nextCursor: string | null;
  status: MatchesStatus;
  refreshing: boolean;
  loadingMore: boolean;
};

/** MAT-22: one page of the match list. */
const PAGE_SIZE = 30;

let state: State = { items: [], nextCursor: null, status: 'loading', refreshing: false, loadingMore: false };
const listeners = new Set<() => void>();
/** Bumped by every reset load, so a stale page never lands over a newer one. */
let generation = 0;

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
  const { data } = await client.query(MatchesQuery, { first: PAGE_SIZE, after }, { requestPolicy: 'network-only' }).toPromise();
  if (gen !== generation) return;
  if (!data) return set({ status: state.status === 'ready' ? 'ready' : 'error', refreshing: false, loadingMore: false });
  const page = data.matches;
  const base = reset ? [] : state.items;
  const seen = new Set(base.map((m) => m.id));
  set({
    items: [...base, ...page.items.filter((m) => !seen.has(m.id))],
    nextCursor: page.nextCursor ?? null,
    status: 'ready',
    refreshing: false,
    loadingMore: false,
  });
}

/** A new match (swipe response, `matchCreated`): newest first, once. A swipe payload has no chat fields yet. */
export function addMatch(
  match: Omit<Match, 'isNew' | 'conversationId' | 'unreadCount' | 'lastMessage' | 'canExtend'> & Partial<Match>,
) {
  if (state.items.some((m) => m.id === match.id)) return;
  // My own swipe response carries no flag: I saw the modal at swipe time (MAT-12).
  set({
    items: [
      { conversationId: null, unreadCount: 0, lastMessage: null, ...match, isNew: match.isNew ?? false, canExtend: match.canExtend ?? !!match.expiresAt },
      ...state.items,
    ],
  });
}

/** MAT-12: the "new" dot goes out at once; the server call is idempotent and fire-and-forget. */
export function markMatchSeen(client: Client, matchId: string) {
  const known = state.items.find((m) => m.id === matchId);
  if (known?.isNew) set({ items: state.items.map((m) => (m.id === matchId ? { ...m, isNew: false } : m)) });
  void client.mutation(MarkMatchSeenMutation, { matchId }).toPromise();
}

/** Unmatch, or `matchRemoved` from the other side (MAT-31). */
export function removeMatch(matchId: string) {
  if (!state.items.some((m) => m.id === matchId)) return;
  set({ items: state.items.filter((m) => m.id !== matchId) });
}

/** MAT-64: an extend (mine, or seen on refetch) moves the expiry; the list ring follows at once. */
export function patchMatch(matchId: string, patch: Partial<Pick<Match, 'expiresAt' | 'canExtend'>>) {
  if (!state.items.some((m) => m.id === matchId)) return;
  set({ items: state.items.map((m) => (m.id === matchId ? { ...m, ...patch } : m)) });
}

export function findMatch(matchId: string): Match | undefined {
  return state.items.find((m) => m.id === matchId);
}

/**
 * The match list (MAT-20..23), shared by the Matches tab, the match profile and the
 * realtime listener so an unmatch or a new match shows everywhere at once.
 */
export function useMatches() {
  const client = useClient();
  const snapshot = useSyncExternalStore(subscribe, () => state);
  /** `silent`: a background refetch (tab focus, after an unmatch) without the pull-to-refresh spinner. */
  const refresh = useCallback((silent = false) => load(client, true, silent), [client]);
  const loadMore = useCallback(() => load(client, false), [client]);
  return { ...snapshot, refresh, loadMore };
}
