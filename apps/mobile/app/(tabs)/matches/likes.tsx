import { useFocusEffect } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Toast, useToast } from '@/features/discover';
import {
  BlurredTile,
  LikerTile,
  LikeProfileSheet,
  likesCount,
  LikesGridSkeleton,
  UpsellSheet,
  useLikesYou,
  type LikeCard,
} from '@/features/matches';
import { errorMessage } from '@/lib/graphql';

const BRAND = '#7C4DFF';
const GOLD = '#F5B83D';

/** Likes you (MAT-25..29): blurred tiles and the Gold pitch, or real cards for Gold. */
export default function LikesYouScreen() {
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

  async function swipe(card: LikeCard, action: 'LIKE' | 'PASS') {
    setOpened(null);
    const result = await likes.swipe(card, action);
    if (!result.ok && result.error.code !== 'ALREADY_SWIPED' && result.error.code !== 'NOT_FOUND') toast.show(errorMessage(t, 'discover', result.error));
  }

  const data = likes.data;
  const count = likesCount(data?.count ?? 0);

  let body;
  if (likes.status === 'loading') {
    body = (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="p-4" scrollEnabled={false}>
        <LikesGridSkeleton />
      </ScrollView>
    );
  } else if (likes.status === 'error' || !data) {
    body = (
      <View className="flex-1 items-center justify-center gap-3 px-8">
        <Text className="text-center text-muted-foreground">{t('matches.likes.error')}</Text>
        <Button variant="outline" onPress={() => void likes.refresh()}>
          <Text>{t('matches.retry')}</Text>
        </Button>
      </View>
    );
  } else if (data.count === 0) {
    body = (
      <View className="flex-1 items-center justify-center gap-3 px-8">
        <View className="size-24 items-center justify-center rounded-full bg-accent">
          <Heart size={44} color={BRAND} />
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
        ListHeaderComponent={<Text className="pb-1 text-muted-foreground">{t('matches.likes.countGold', { count: data.count, shown: count })}</Text>}
        renderItem={({ item }) => <LikerTile card={item} onPress={() => setOpened(item)} />}
        onEndReached={() => void likes.loadMore()}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={likes.refreshing} onRefresh={() => void likes.refresh()} tintColor={BRAND} />}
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
            <Text className="text-center text-xl font-extrabold">{t('matches.likes.countFree', { count: data.count, shown: count })}</Text>
            <Text className="text-center text-muted-foreground">{t('matches.likes.upsellBody')}</Text>
            <Button className="w-full bg-gold" onPress={() => setUpsell(true)}>
              <Heart size={18} color="#FFFFFF" fill="#FFFFFF" />
              <Text className="text-white">{t('matches.likes.seeWho')}</Text>
            </Button>
          </View>
        }
        renderItem={({ item }) => <BlurredTile preview={item.preview} onPress={() => setUpsell(true)} />}
        refreshControl={<RefreshControl refreshing={likes.refreshing} onRefresh={() => void likes.refresh()} tintColor={GOLD} />}
      />
    );
  }

  return (
    <View className="flex-1 bg-background">
      {body}
      <Toast message={toast.message} />
      <LikeProfileSheet card={opened} onClose={() => setOpened(null)} onSwipe={(card, action) => void swipe(card, action)} />
      <UpsellSheet open={upsell} count={count} onClose={() => setUpsell(false)} />
    </View>
  );
}
