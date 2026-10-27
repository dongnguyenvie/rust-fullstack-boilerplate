import { Image } from 'expo-image';
import { Search, X } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/shared/components/bottom-sheet';
import { Text } from '@/shared/ui/text';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import type { Gif } from '../types';
import { GIF_QUERY_MAX, useGifSearch } from '../hooks/use-gif-search';

const COLUMNS = 3;
const GAP = 4;
const SIDE_PADDING = 12;

/**
 * CHA-75: trending on open, a debounced search, a grid of GIFs animating in place with
 * paging by the `endCursor`, and the GIPHY attribution. A tap picks the GIF (sent at once).
 */
export function GifPicker({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (gif: Gif) => void;
}) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cell = Math.floor((width - SIDE_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS);

  const [query, setQuery] = useState('');
  const gifs = useGifSearch(open, query);

  const close = () => {
    gifs.reset();
    setQuery('');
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
            maxLength={GIF_QUERY_MAX}
            returnKeyType="search"
            autoCorrect={false}
          />
        </View>
        <Pressable
          className="size-10 items-center justify-center"
          onPress={close}
          hitSlop={8}
          aria-label={t('common.close')}
        >
          <X size={22} color={colors.primary} />
        </Pressable>
      </View>
      <FlatList
        data={gifs.items}
        keyExtractor={(gif) => gif.id}
        numColumns={COLUMNS}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: SIDE_PADDING, gap: GAP }}
        columnWrapperStyle={{ gap: GAP }}
        onEndReached={gifs.loadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          gifs.loading ? (
            <ActivityIndicator className="py-10" color={colors.primary} />
          ) : (
            <Text className="py-10 text-center text-muted-foreground">
              {gifs.error ? t('chat.gifs.error') : t('chat.gifs.empty')}
            </Text>
          )
        }
        ListFooterComponent={
          gifs.loading && gifs.items.length ? (
            <ActivityIndicator className="py-3" color={colors.primary} />
          ) : undefined
        }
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
      <Text className="py-2 text-center text-xs font-semibold text-muted-foreground">
        {t('chat.gifs.poweredBy')}
      </Text>
    </BottomSheet>
  );
}
