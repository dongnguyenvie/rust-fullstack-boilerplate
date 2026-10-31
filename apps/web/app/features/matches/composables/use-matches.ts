import { useEventListener } from '@vueuse/core';
import { matches as fetchMatches } from '~/core/api/__generated__/member/matches/matches';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import type { MatchItem } from '../matches-types';
import { withConversations } from './match-conversations';
import { useItsAMatch } from './use-its-a-match';
import { useSafety } from '~/features/safety';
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

  /** One page of matches, each with its conversation. */
  async function fetchPage(after: string | null) {
    const page = await fetchMatches({ first: MATCHES_PAGE, ...(after ? { after } : {}) });
    return {
      items: await withConversations(page.data ?? []),
      next: page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null,
    };
  }

  async function refresh() {
    if (!items.value.length) status.value = 'loading';
    try {
      const page = await fetchPage(null);
      refreshError.value = null;
      items.value = page.items;
      cursor.value = page.next;
      status.value = 'ready';
    } catch (error) {
      if (!items.value.length) status.value = 'error';
      else refreshError.value = errorFailure(error);
    }
  }

  async function loadMore() {
    if (!cursor.value || loadingMore.value) return;
    loadingMore.value = true;
    loadMoreError.value = null;
    try {
      const page = await fetchPage(cursor.value);
      const held = new Set(items.value.map((item) => item.id));
      items.value = [...items.value, ...page.items.filter((item) => !held.has(item.id))];
      cursor.value = page.next;
    } catch (error) {
      loadMoreError.value = errorFailure(error);
    } finally {
      loadingMore.value = false;
    }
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
