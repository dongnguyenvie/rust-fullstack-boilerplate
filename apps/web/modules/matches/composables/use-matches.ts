import { useEventListener } from '@vueuse/core';
import { useQuery } from 'villus';
import { LikesYouDocument, MatchesDocument, type LikesYouQuery } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/modules/graphql/graphql-errors';
import type { MatchItem } from '../matches-types';

/** MAT-22: page size of the match list. */
const MATCHES_PAGE = 30;
/** MAT-28: page size of the Gold likes list. */
const LIKES_PAGE = 20;

/**
 * The member's active matches (MAT-20..24). New matches (no message yet,
 * newest first) come from here; the conversations section is the live chat
 * inbox (`useChatInbox`). Refetches whenever a match is created or removed
 * (MAT-29).
 */
export function useMatches() {
  const items = ref<MatchItem[]>([]);
  const cursor = ref<string | null>(null);
  const status = ref<'loading' | 'ready' | 'error'>('loading');
  const loadingMore = ref(false);
  /** ENG-100: a failed page or refetch keeps the rows on screen and says so. */
  const loadMoreError = ref<ApiFailure | null>(null);
  const refreshError = ref<ApiFailure | null>(null);
  const { version } = useItsAMatch();

  const query = useQuery({ query: MatchesDocument, variables: { input: { first: MATCHES_PAGE, after: null as string | null } }, fetchOnMount: false });

  async function load() {
    if (!items.value.length) status.value = 'loading';
    const { data, error } = await query.execute({ variables: { input: { first: MATCHES_PAGE, after: null } }, cachePolicy: 'network-only' });
    if (error || !data) {
      if (!items.value.length) status.value = 'error';
      else refreshError.value = operationFailure(error);
      return;
    }
    refreshError.value = null;
    items.value = data.matches.data;
    cursor.value = data.matches.pageInfo.hasNextPage ? (data.matches.pageInfo.endCursor ?? null) : null;
    status.value = 'ready';
  }

  async function loadMore() {
    if (!cursor.value || loadingMore.value) return;
    loadingMore.value = true;
    loadMoreError.value = null;
    const { data, error } = await query.execute({ variables: { input: { first: MATCHES_PAGE, after: cursor.value } }, cachePolicy: 'network-only' });
    loadingMore.value = false;
    if (!data) {
      loadMoreError.value = operationFailure(error);
      return;
    }
    const held = new Set(items.value.map((item) => item.id));
    items.value = [...items.value, ...data.matches.data.filter((item) => !held.has(item.id))];
    cursor.value = data.matches.pageInfo.hasNextPage ? (data.matches.pageInfo.endCursor ?? null) : null;
  }

  function drop(matchId: string) {
    items.value = items.value.filter((item) => item.id !== matchId);
  }

  const newMatches = computed(() =>
    items.value.filter((item) => !item.lastMessage).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  );

  onMounted(load);
  watch(version, () => void load());
  useEventListener(window, 'focus', () => void load());
  // SAF-3: a blocked member leaves the lists before the refetch lands.
  const { blocked } = useSafety();
  watch(blocked, (ids) => {
    items.value = items.value.filter((item) => !ids.includes(item.other.userId));
  });

  return { items, status, newMatches, hasMore: computed(() => !!cursor.value), loadingMore, loadMoreError, refreshError, load, loadMore, drop };
}

/**
 * Likes you (MAT-25..29, MAT-44): the count for everyone, blurred tiles for
 * free and Plus, real profiles for Gold (`unlocked`). Refetched on focus and
 * after every match change.
 */
export function useLikesYou() {
  const result = ref<LikesYouQuery['likesYou'] | null>(null);
  const status = ref<'loading' | 'ready' | 'error'>('loading');
  const loadingMore = ref(false);
  const loadMoreError = ref<ApiFailure | null>(null);
  const refreshError = ref<ApiFailure | null>(null);
  const { version } = useItsAMatch();

  const query = useQuery({ query: LikesYouDocument, variables: { input: { first: LIKES_PAGE, after: null as string | null } }, fetchOnMount: false });

  async function load() {
    if (!result.value) status.value = 'loading';
    const { data, error } = await query.execute({ variables: { input: { first: LIKES_PAGE, after: null } }, cachePolicy: 'network-only' });
    if (error || !data) {
      if (!result.value) status.value = 'error';
      else refreshError.value = operationFailure(error);
      return;
    }
    refreshError.value = null;
    result.value = data.likesYou;
    status.value = 'ready';
  }

  async function loadMore() {
    const current = result.value;
    const after = current?.pageInfo.hasNextPage ? (current.pageInfo.endCursor ?? null) : null;
    if (!current || !after || loadingMore.value) return;
    loadingMore.value = true;
    loadMoreError.value = null;
    const { data, error } = await query.execute({ variables: { input: { first: LIKES_PAGE, after } }, cachePolicy: 'network-only' });
    loadingMore.value = false;
    if (!data) {
      loadMoreError.value = operationFailure(error);
      return;
    }
    const held = new Set(current.profiles.map((like) => like.profile.userId));
    result.value = {
      ...data.likesYou,
      profiles: [...current.profiles, ...data.likesYou.profiles.filter((like) => !held.has(like.profile.userId))],
    };
  }

  /** A like or pass from the list takes the card out at once (MAT-28). */
  function drop(userId: string) {
    const current = result.value;
    if (!current) return;
    const profiles = current.profiles.filter((like) => like.profile.userId !== userId);
    const count = Math.max(0, current.count - (current.profiles.length - profiles.length));
    result.value = { ...current, profiles, count };
  }

  onMounted(load);
  watch(version, () => void load());
  useEventListener(window, 'focus', () => void load());
  const { blocked } = useSafety();
  watch(blocked, (ids) => ids.forEach(drop));

  return {
    result,
    status,
    count: computed(() => result.value?.count ?? 0),
    unlocked: computed(() => result.value?.unlocked ?? false),
    hasMore: computed(() => !!result.value?.pageInfo.hasNextPage),
    loadingMore,
    loadMoreError,
    refreshError,
    load,
    loadMore,
    drop,
  };
}
