import { useFocusEffect, useRouter } from 'expo-router';
import { MessageCircle, Shield } from 'lucide-react-native';
import { useCallback, useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InlineError, LoadError } from '@/shared/components/load-error';
import { Text } from '@/shared/ui/text';
import { ConversationRow, useConversations } from '@/features/chat';
import { NewMatchesRow } from '../components/new-matches-row';
import { useLikesYou } from '../hooks/use-likes-you';
import { useMatches } from '../matches-store';

import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

/** Matches tab (MAT-20): new matches led by the likes-you tile, then conversations (CHA-3, CHA-21). */
export function MatchesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const palette = useThemeColors();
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
    ? {
        count: likes.data.count,
        imageUrl: likes.data.unlocked
          ? likes.data.profiles[0]?.profile.photos[0]?.url
          : likes.data.previews[0]?.imageUrl,
      }
    : null;
  const empty = matches.status === 'ready' && matches.items.length === 0;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="flex-row items-center justify-between px-[18px] py-2">
        <Text className="text-2xl font-bold">{t('matches.title')}</Text>
        <Pressable
          className="size-[38px] items-center justify-center rounded-full border border-border bg-card"
          onPress={() => router.push(routes.safety)}
          aria-label={t('safety.center.title')}
          hitSlop={6}
        >
          <Shield size={18} color={palette.ink2} />
        </Pressable>
      </View>
      <ScrollView
        contentContainerClassName="gap-2 pb-8"
        refreshControl={
          <RefreshControl
            refreshing={matches.refreshing || likes.refreshing}
            onRefresh={onRefresh}
            tintColor={palette.accent}
          />
        }
      >
        <Text className="px-[18px] pt-1.5 text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
          {t('matches.newMatches')}
        </Text>
        <NewMatchesRow
          matches={newMatches}
          loading={matches.status === 'loading'}
          likes={likesTile}
          onLikes={() => router.push(routes.likes)}
          onMatch={(match) => router.push(routes.matchDetail(match.id))}
          onEndReached={() => void matches.loadMore()}
        />
        {empty ? <Text className="px-5 text-muted-foreground">{t('matches.empty')}</Text> : null}
        {matches.status === 'error' ? (
          <LoadError title={t('matches.error')} error={matches.error} ns="matches" onRetry={onRefresh} />
        ) : null}
        {matches.refreshError ? (
          <InlineError error={matches.refreshError} ns="matches" onRetry={() => void matches.refresh()} />
        ) : null}
        {matches.loadMoreError ? (
          <InlineError error={matches.loadMoreError} ns="matches" onRetry={() => void matches.loadMore()} />
        ) : null}

        <Text className="px-[18px] pt-3 text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
          {t('matches.messages')}
        </Text>
        {conversations.items.length > 0 ? (
          <View>
            {conversations.items.map((conversation) => (
              <ConversationRow
                key={conversation.id}
                conversation={conversation}
                onPress={() => router.push(routes.chat(conversation.id))}
              />
            ))}
          </View>
        ) : (
          <View className="mx-[18px] items-center gap-3 rounded-card border border-border bg-card px-6 py-10">
            <MessageCircle size={36} color={palette.accent} />
            <Text className="text-center text-muted-foreground">{t('matches.messagesEmpty')}</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
