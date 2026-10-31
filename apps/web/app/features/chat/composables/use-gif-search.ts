import { searchGifs, trendingGifs } from '~/core/api/__generated__/member/chats/chats';
import { GIF_PAGE, type ChatGif } from '../chat-types';
import { ref } from 'vue';
import { useI18n } from '#imports';

/**
 * CHA-72, CHA-75: GIFs for the picker, trending while `query` is empty and a
 * search otherwise, a page at a time. Answers to a query the member has
 * since changed are dropped.
 */
export function useGifSearch() {
  const { locale } = useI18n();

  const query = ref('');
  const items = ref<ChatGif[]>([]);
  const nextCursor = ref<string | null>(null);
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const loadingMore = ref(false);
  let requestId = 0;

  async function fetchPage(after: string | null) {
    const search = query.value.trim().slice(0, 50);
    try {
      if (!search) return await trendingGifs({ first: GIF_PAGE, ...(after ? { after } : {}) });
      return await searchGifs({
        query: search,
        first: GIF_PAGE,
        ...(after ? { after } : {}),
        locale: locale.value === 'vi' ? 'vi' : 'en',
      });
    } catch {
      // No GIFs: the picker shows its empty state.
      return null;
    }
  }

  /** The first page for the current `query`; a failure shows as `status` 'error' with a retry. */
  async function refresh() {
    const id = ++requestId;
    status.value = 'loading';
    const page = await fetchPage(null);
    if (id !== requestId) return;
    if (!page) {
      status.value = 'error';
      return;
    }
    items.value = page.data ?? [];
    nextCursor.value = page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null;
    status.value = 'ready';
  }

  /** "Show more": a failed page leaves the button for another try. */
  async function loadMore() {
    if (nextCursor.value === null || loadingMore.value) return;
    const id = requestId;
    loadingMore.value = true;
    const page = await fetchPage(nextCursor.value);
    loadingMore.value = false;
    if (id !== requestId || !page) return;
    const held = new Set(items.value.map((gif) => gif.id));
    items.value = [...items.value, ...(page.data ?? []).filter((gif) => !held.has(gif.id))];
    nextCursor.value = page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null;
  }

  return { query, items, nextCursor, status, loadingMore, refresh, loadMore };
}
