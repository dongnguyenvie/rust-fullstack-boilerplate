import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { attempt, ok, type ApiError, type PageChatGif, type Result } from '@/core/api';
import { searchGifs, trendingGifs } from '@/core/api/__generated__/chats/chats';
import type { Gif } from '../types';

/** CHA-72: 24 per page; queries are 1–50 characters. */
const PAGE_SIZE = 24;
export const GIF_QUERY_MAX = 50;
/** CHA-75. */
const DEBOUNCE_MS = 400;

type Page = { data: Gif[]; nextCursor: string | null };
const toPage = (page: PageChatGif): Page => ({
  data: page.data ?? [],
  nextCursor: page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null,
});

/**
 * CHA-75: trending while `query` is empty, else a debounced search, paged by the `endCursor`.
 * Loads while `open`; `reset` drops the results when the picker closes.
 */
export function useGifSearch(open: boolean, query: string) {
  const { i18n } = useTranslation();
  const locale = i18n.language === 'vi' ? 'vi' : 'en';
  const [term, setTerm] = useState('');
  const [items, setItems] = useState<Gif[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const generation = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    const id = setTimeout(() => setTerm(query.trim().slice(0, GIF_QUERY_MAX)), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [query]);

  const fetchPage = useCallback(
    async (q: string, after: string | null): Promise<Result<Page>> => {
      const cursor = after ?? undefined;
      const result = await attempt(() =>
        q
          ? searchGifs({ query: q, first: PAGE_SIZE, after: cursor, locale })
          : trendingGifs({ first: PAGE_SIZE, after: cursor }),
      );
      return result.ok ? ok(toPage(result.value)) : result;
    },
    [locale],
  );

  const load = useCallback(
    async (q: string, after: string | null) => {
      if (after && busy.current) return;
      const gen = !after ? ++generation.current : generation.current;
      busy.current = true;
      setLoading(true);
      if (!after) setError(null);
      const result = await fetchPage(q, after);
      if (gen !== generation.current) return;
      busy.current = false;
      setLoading(false);
      if (!result.ok) return void (!after && setError(result.error));
      const page = result.value;
      setItems((current) => {
        const base = !after ? [] : current;
        const seen = new Set(base.map((g) => g.id));
        return [...base, ...page.data.filter((g) => !seen.has(g.id))];
      });
      setNextCursor(page.nextCursor);
    },
    [fetchPage],
  );

  useEffect(() => {
    if (open) void load(term, null);
  }, [open, term, load]);

  const reset = useCallback(() => {
    generation.current++;
    busy.current = false;
    setLoading(false);
    setTerm('');
    setItems([]);
    setNextCursor(null);
  }, []);

  return {
    items,
    loading,
    error,
    loadMore: () => nextCursor != null && void load(term, nextCursor),
    reset,
  };
}
