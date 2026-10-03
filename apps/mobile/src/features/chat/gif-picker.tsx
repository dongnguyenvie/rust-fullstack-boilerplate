import { Image } from 'expo-image';
import { Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useClient } from 'urql';
import { Text } from '@/components/ui/text';
import { SearchGifsQuery, TrendingGifsQuery } from './chat.graphql';
import type { Gif } from './use-conversation';

/** Plum 500: readable on both light and dark sheets. */
const BRAND = '#7C4DFF';
/** CHA-72: 24 per page; queries are 1–50 characters. */
const PAGE_SIZE = 24;
const QUERY_MAX = 50;
/** CHA-75. */
const DEBOUNCE_MS = 400;
const COLUMNS = 3;
const GAP = 4;
const SIDE_PADDING = 12;

type Page = { data: Gif[]; nextOffset?: number | null } | null;

/**
 * CHA-75: trending on open, a debounced search, a grid of GIFs animating in place with
 * paging by `nextOffset`, and the GIPHY attribution. A tap picks the GIF (sent at once).
 */
export function GifPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (gif: Gif) => void }) {
  const { t, i18n } = useTranslation();
  const client = useClient();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - SIDE_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);
  const locale = i18n.language === 'vi' ? 'vi' : 'en';

  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');
  const [items, setItems] = useState<Gif[]>([]);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  const busy = useRef(false);

  useEffect(() => {
    const id = setTimeout(() => setTerm(query.trim().slice(0, QUERY_MAX)), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [query]);

  const fetchPage = useCallback(
    async (q: string, offset: number): Promise<Page> => {
      if (q) {
        const { data } = await client.query(SearchGifsQuery, { query: q, first: PAGE_SIZE, offset, locale }).toPromise();
        return data?.searchGifs ?? null;
      }
      const { data } = await client.query(TrendingGifsQuery, { first: PAGE_SIZE, offset }).toPromise();
      return data?.trendingGifs ?? null;
    },
    [client, locale],
  );

  const load = useCallback(
    async (q: string, offset: number) => {
      if (offset > 0 && busy.current) return;
      const gen = offset === 0 ? ++generation.current : generation.current;
      busy.current = true;
      setLoading(true);
      if (offset === 0) setFailed(false);
      const page = await fetchPage(q, offset);
      if (gen !== generation.current) return;
      busy.current = false;
      setLoading(false);
      if (!page) return void (offset === 0 && setFailed(true));
      setItems((current) => {
        const base = offset === 0 ? [] : current;
        const seen = new Set(base.map((g) => g.id));
        return [...base, ...page.data.filter((g) => !seen.has(g.id))];
      });
      setNextOffset(page.nextOffset ?? null);
    },
    [fetchPage],
  );

  useEffect(() => {
    if (open) void load(term, 0);
  }, [open, term, load]);

  const close = () => {
    generation.current++;
    busy.current = false;
    setLoading(false);
    setQuery('');
    setTerm('');
    setItems([]);
    setNextOffset(null);
    onClose();
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <View className="flex-1 justify-end">
        <Pressable className="absolute inset-0 bg-black/40" onPress={close} aria-label={t('chat.gifs.close')} />
        <SafeAreaView edges={['bottom']} className="h-[80%] rounded-t-card bg-background pt-3">
          <View className="mb-3 h-1 w-10 self-center rounded-full bg-muted" />
          <View className="flex-row items-center gap-2 px-3 pb-3">
            <View className="h-11 flex-1 flex-row items-center gap-2 rounded-3xl bg-muted px-4">
              <Search size={18} color="#7A718B" />
              <TextInput
                className="flex-1 text-base text-foreground"
                placeholder={t('chat.gifs.search')}
                placeholderTextColor="#7A718B"
                value={query}
                onChangeText={setQuery}
                maxLength={QUERY_MAX}
                returnKeyType="search"
                autoCorrect={false}
              />
            </View>
            <Pressable className="size-10 items-center justify-center" onPress={close} hitSlop={8} aria-label={t('chat.gifs.close')}>
              <X size={22} color={BRAND} />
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
            onEndReached={() => nextOffset != null && void load(term, nextOffset)}
            onEndReachedThreshold={0.5}
            ListEmptyComponent={
              loading ? (
                <ActivityIndicator className="py-10" color={BRAND} />
              ) : (
                <Text className="py-10 text-center text-muted-foreground">{failed ? t('chat.gifs.error') : t('chat.gifs.empty')}</Text>
              )
            }
            ListFooterComponent={loading && items.length ? <ActivityIndicator className="py-3" color={BRAND} /> : undefined}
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
                  style={{ width: cell, height: cell, borderRadius: 8, backgroundColor: '#F0F0F4' }}
                  contentFit="cover"
                  recyclingKey={gif.id}
                />
              </Pressable>
            )}
          />
          <Text className="py-2 text-center text-xs font-semibold text-muted-foreground">{t('chat.gifs.poweredBy')}</Text>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
