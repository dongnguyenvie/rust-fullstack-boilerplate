import { useFocusEffect } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import { Text } from '@/shared/ui/text';
import { useToast } from '@/shared/components/toast';
import { BlurredTile, LikerTile, LikesGridSkeleton } from '../components/likes-grid';
import { LikeProfileSheet } from '../components/like-profile-sheet';
import { likesCount } from '../format';
import { UpsellSheet } from '../components/upsell-sheet';
import { useLikesYou, type LikeAction, type LikeCard } from '../hooks/use-likes-you';
import { InlineError, LoadError } from '@/shared/components/load-error';

import { errorMessage } from '@/core/graphql';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { COLORS } from '@/shared/theme/colors';

/** Likes you (MAT-25..29): blurred tiles and the Gold pitch, or real cards for Gold. */
export function LikesScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const toast = useToast();
  const likes = useLikesYou();
  const [opened, setOpened] = useState<LikeCard | null>(null);
  const [upsell, setUpsell] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void likes.refresh(true);
    }, [likes.refresh]),
  );

  async function swipe(card: LikeCard, action: LikeAction) {
    setOpened(null);
    const result = await likes.swipe(card, action);
    if (!result.ok && result.error.code !== 'ALREADY_SWIPED' && result.error.code !== 'NOT_FOUND')
      toast.show(errorMessage(t, 'discover', result.error));
  }

  const data = likes.data;
  const count = likesCount(data?.count ?? 0);

  let body;
  if (likes.status === 'loading') {
    body = (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="p-4"
        scrollEnabled={false}
      >
        <LikesGridSkeleton />
      </ScrollView>
    );
  } else if (likes.status === 'error' || !data) {
    body = (
      <LoadError
        className="flex-1"
        title={t('matches.likes.error')}
        error={likes.error}
        ns="matches"
        onRetry={() => void likes.refresh()}
      />
    );
  } else if (data.count === 0) {
    body = (
      <View className="flex-1 items-center justify-center gap-3 px-8">
        <View className="size-24 items-center justify-center rounded-full bg-accent">
          <Heart size={44} color={colors.primary} />
        </View>
        <Text className="text-center text-2xl font-extrabold">{t('matches.likes.emptyTitle')}</Text>
        <Text className="text-center text-muted-foreground">{t('matches.likes.emptyBody')}</Text>
      </View>
    );
  } else if (data.unlocked) {
    body = (
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        data={data.profiles}
        keyExtractor={(card) => card.profile.userId}
        numColumns={2}
        columnWrapperClassName="justify-between"
        contentContainerClassName="gap-3 p-4"
        ListHeaderComponent={
          <View>
            {likes.refreshError ? (
              <InlineError
                error={likes.refreshError}
                ns="matches"
                onRetry={() => void likes.refresh()}
                className="px-0"
              />
            ) : null}
            <Text className="pb-1 text-muted-foreground">
              {t('matches.likes.countGold', { count: data.count, shown: count })}
            </Text>
          </View>
        }
        ListFooterComponent={
          likes.loadMoreError ? (
            <InlineError
              error={likes.loadMoreError}
              ns="matches"
              onRetry={() => void likes.loadMore()}
              className="px-0"
            />
          ) : undefined
        }
        renderItem={({ item }) => <LikerTile card={item} onPress={() => setOpened(item)} />}
        onEndReached={() => void likes.loadMore()}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={likes.refreshing}
            onRefresh={() => void likes.refresh()}
            tintColor={colors.primary}
          />
        }
      />
    );
  } else {
    body = (
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        data={data.previews.map((preview, i) => ({ preview, key: String(i) }))}
        numColumns={2}
        columnWrapperClassName="justify-between"
        contentContainerClassName="gap-3 p-4"
        ListHeaderComponent={
          <View className="items-center gap-3 pb-2">
            {likes.refreshError ? (
              <InlineError error={likes.refreshError} ns="matches" onRetry={() => void likes.refresh()} />
            ) : null}
            <Text className="text-center text-xl font-extrabold">
              {t('matches.likes.countFree', { count: data.count, shown: count })}
            </Text>
            <Text className="text-center text-muted-foreground">{t('matches.likes.upsellBody')}</Text>
            <Button className="w-full bg-gold" onPress={() => setUpsell(true)}>
              <Heart size={18} color={COLORS.white} fill={COLORS.white} />
              <Text className="text-white">{t('matches.likes.seeWho')}</Text>
            </Button>
          </View>
        }
        renderItem={({ item }) => <BlurredTile preview={item.preview} onPress={() => setUpsell(true)} />}
        refreshControl={
          <RefreshControl
            refreshing={likes.refreshing}
            onRefresh={() => void likes.refresh()}
            tintColor={COLORS.gold}
          />
        }
      />
    );
  }

  return (
    <View className="flex-1 bg-background">
      {body}
      <LikeProfileSheet
        card={opened}
        onClose={() => setOpened(null)}
        onSwipe={(card, action) => void swipe(card, action)}
      />
      <UpsellSheet open={upsell} count={count} onClose={() => setUpsell(false)} />
    </View>
  );
}
