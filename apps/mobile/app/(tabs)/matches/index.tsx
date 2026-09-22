import { useFocusEffect, useRouter } from 'expo-router';
import { MessageCircle, RefreshCw } from 'lucide-react-native';
import { useCallback, useMemo } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ConversationRow, useConversations } from '@/features/chat';
import { NewMatchesRow, useLikesYou, useMatches } from '@/features/matches';

const BRAND = '#7444C0';

/** Matches tab (MAT-20): new matches led by the likes-you tile, then conversations (CHA-3, CHA-21). */
export default function MatchesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const matches = useMatches();
  const likes = useLikesYou();
  const conversations = useConversations();

  // MAT-29: the list and the likes count refetch on every tab focus.
  useFocusEffect(
    useCallback(() => {
      void matches.refresh(true);
      void likes.refresh(true);
      void conversations.refresh(true);
    }, [matches.refresh, likes.refresh, conversations.refresh]),
  );

  const onRefresh = () => {
    void matches.refresh();
    void likes.refresh();
    void conversations.refresh();
  };

  // CHA-3: a match leaves the new-matches strip once its conversation has a message.
  const newMatches = useMemo(() => {
    const talking = new Set(conversations.items.map((c) => c.matchId));
    return matches.items.filter((m) => !m.lastMessage && !talking.has(m.id));
  }, [matches.items, conversations.items]);

  const likesTile = likes.data
    ? { count: likes.data.count, imageUrl: likes.data.unlocked ? likes.data.profiles[0]?.profile.photos[0]?.url : likes.data.previews[0]?.imageUrl }
    : null;
  const empty = matches.status === 'ready' && matches.items.length === 0;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="px-5 pb-2 pt-3">
        <Text className="text-3xl font-extrabold text-brand">{t('matches.title')}</Text>
      </View>
      <ScrollView
        contentContainerClassName="gap-4 pb-8"
        refreshControl={<RefreshControl refreshing={matches.refreshing || likes.refreshing} onRefresh={onRefresh} tintColor={BRAND} />}
      >
        <Text className="px-5 pt-2 text-sm font-semibold uppercase text-muted-foreground">{t('matches.newMatches')}</Text>
        <NewMatchesRow
          matches={newMatches}
          loading={matches.status === 'loading'}
          likes={likesTile}
          onLikes={() => router.push('/matches/likes')}
          onMatch={(match) => router.push({ pathname: '/matches/[matchId]', params: { matchId: match.id } })}
          onEndReached={() => void matches.loadMore()}
        />
        {empty ? <Text className="px-5 text-muted-foreground">{t('matches.empty')}</Text> : null}
        {matches.status === 'error' ? (
          <View className="flex-row items-center gap-3 px-5">
            <Text className="flex-1 text-muted-foreground">{t('matches.error')}</Text>
            <Button variant="outline" size="sm" onPress={onRefresh}>
              <RefreshCw size={16} color={BRAND} />
              <Text>{t('matches.retry')}</Text>
            </Button>
          </View>
        ) : null}

        <Text className="px-5 pt-4 text-sm font-semibold uppercase text-muted-foreground">{t('matches.messages')}</Text>
        {conversations.items.length > 0 ? (
          <View>
            {conversations.items.map((conversation) => (
              <ConversationRow
                key={conversation.id}
                conversation={conversation}
                onPress={() => router.push({ pathname: '/chat/[conversationId]', params: { conversationId: conversation.id } })}
              />
            ))}
          </View>
        ) : (
          <View className="mx-5 items-center gap-3 rounded-card bg-muted/50 px-6 py-10">
            <MessageCircle size={36} color={BRAND} />
            <Text className="text-center text-muted-foreground">{t('matches.messagesEmpty')}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
