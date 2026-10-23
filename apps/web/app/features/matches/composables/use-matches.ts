import { useEventListener } from '@vueuse/core';
import { useQuery } from 'villus';
import { MatchesDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import type { MatchItem } from '../matches-types';
import { useItsAMatch } from './use-its-a-match';
import { useSafety } from '~/features/safety/composables/use-safety';
import { computed, onMounted, ref, watch } from 'vue';

/** MAT-22: page size of the match list. */
const MATCHES_PAGE = 30;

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

  const query = useQuery({
    query: MatchesDocument,
    variables: { input: { first: MATCHES_PAGE, after: null as string | null } },
    fetchOnMount: false,
  });

  async function refresh() {
    if (!items.value.length) status.value = 'loading';
    const { data, error } = await query.execute({
      variables: { input: { first: MATCHES_PAGE, after: null } },
    });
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
    const { data, error } = await query.execute({
      variables: { input: { first: MATCHES_PAGE, after: cursor.value } },
    });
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

  onMounted(refresh);
  watch(version, () => void refresh());
  useEventListener(window, 'focus', () => void refresh());
  // SAF-3: a blocked member leaves the lists before the refetch lands.
  const { blocked } = useSafety();
  watch(blocked, (ids) => {
    items.value = items.value.filter((item) => !ids.includes(item.other.userId));
  });

  return {
    items,
    status,
    newMatches,
    hasMore: computed(() => !!cursor.value),
    loadingMore,
    loadMoreError,
    refreshError,
    refresh,
    loadMore,
    drop,
  };
}
