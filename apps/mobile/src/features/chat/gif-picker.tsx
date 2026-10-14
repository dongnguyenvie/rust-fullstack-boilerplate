import { Image } from 'expo-image';
import { Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/components/bottom-sheet';
import { useClient } from 'urql';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/use-theme-colors';
import { SearchGifsDocument, TrendingGifsDocument } from '@/graphql';
import type { Gif } from './types';

/** Plum 500: readable on both light and dark sheets. */
/** CHA-72: 24 per page; queries are 1–50 characters. */
const PAGE_SIZE = 24;
const QUERY_MAX = 50;
/** CHA-75. */
const DEBOUNCE_MS = 400;
const COLUMNS = 3;
const GAP = 4;
const SIDE_PADDING = 12;

type GifPageData = { data: Gif[]; pageInfo: { hasNextPage: boolean; endCursor?: string | null } };
const toPage = (page: GifPageData) => ({ data: page.data, nextCursor: page.pageInfo.hasNextPage ? (page.pageInfo.endCursor ?? null) : null });

type Page = { data: Gif[]; nextCursor: string | null } | null;

/**
 * CHA-75: trending on open, a debounced search, a grid of GIFs animating in place with
 * paging by the `endCursor`, and the GIPHY attribution. A tap picks the GIF (sent at once).
 */
export function GifPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (gif: Gif) => void }) {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const client = useClient();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - SIDE_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const locale = i18n.language === 'vi' ? 'vi' : 'en';

  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  const [items, setItems] = useState<Gif[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    const id = setTimeout(() => setTerm(query.trim().slice(0, QUERY_MAX)), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [query]);

  const fetchPage = useCallback(
    async (q: string, after: string | null): Promise<Page> => {
      if (q) {
        const { data } = await client.query(SearchGifsDocument, { input: { query: q, first: PAGE_SIZE, after, locale } }).toPromise();
        return data ? toPage(data.searchGifs) : null;
      }
      const { data } = await client.query(TrendingGifsDocument, { input: { first: PAGE_SIZE, after } }).toPromise();
      return data ? toPage(data.trendingGifs) : null;
    },
    [client, locale],
  );

  const load = useCallback(
    async (q: string, after: string | null) => {
      if (after && busy.current) return;
      const gen = !after ? ++generation.current : generation.current;
      busy.current = true;
      setLoading(true);
      if (!after) setFailed(false);
      const page = await fetchPage(q, after);
      if (gen !== generation.current) return;
      busy.current = false;
      setLoading(false);
      if (!page) return void (!after && setFailed(true));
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

  const close = () => {
    generation.current++;
    busy.current = false;
    setLoading(false);
    setQuery('');
    setTerm('');
    setItems([]);
    setNextCursor(null);
    onClose();
  };

  return (
    <BottomSheet open={open} onClose={close} className="h-[80%] px-0 pb-0">
      <View className="flex-row items-center gap-2 px-3 pb-3">
        <View className="h-11 flex-1 flex-row items-center gap-2 rounded-3xl bg-muted px-4">
          <Search size={18} color={colors.muted} />
          <TextInput
            className="flex-1 text-base text-foreground"
            placeholder={t('chat.gifs.search')}
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            maxLength={QUERY_MAX}
            returnKeyType="search"
            autoCorrect={false}
          />
        </View>
        <Pressable className="size-10 items-center justify-center" onPress={close} hitSlop={8} aria-label={t('common.close')}>
          <X size={22} color={colors.primary} />
        </Pressable>
      </View>
      <FlatList
        data={items}
        keyExtractor={(gif) => gif.id}
        numColumns={COLUMNS}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: SIDE_PADDING, gap: GAP }}
        columnWrapperStyle={{ gap: GAP }}
        onEndReached={() => nextCursor != null && void load(term, nextCursor)}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator className="py-10" color={colors.primary} />
          ) : (
            <Text className="py-10 text-center text-muted-foreground">{failed ? t('chat.gifs.error') : t('chat.gifs.empty')}</Text>
          )
        }
        ListFooterComponent={loading && items.length ? <ActivityIndicator className="py-3" color={colors.primary} /> : undefined}
        renderItem={({ item: gif }) => (
          <Pressable
            onPress={() => {
              onPick(gif);
              close();
            }}
            aria-label={gif.title || t('chat.sendGif')}
          >
            <Image
              source={{ uri: gif.url }}
              placeholder={{ uri: gif.stillUrl }}
              style={{ width: cell, height: cell, borderRadius: 8, backgroundColor: colors.line }}
              contentFit="cover"
              recyclingKey={gif.id}
            />
          </Pressable>
        )}
      />
      <Text className="py-2 text-center text-xs font-semibold text-muted-foreground">{t('chat.gifs.poweredBy')}</Text>
    </BottomSheet>
  );
}
