import { useFocusEffect, useRouter } from 'expo-router';
import { MessageCircle, RefreshCw } from 'lucide-react-native';
import { useCallback } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ConversationRow, ConversationRowSkeleton, useConversations } from '@/features/chat';
import { usePalette } from '@/features/profile-card';

/** Chat tab (CHA-21..23): conversations with messages, latest first; live through `ChatEvents`. */
export default function ChatListScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const palette = usePalette();
  const conversations = useConversations();

  useFocusEffect(
    useCallback(() => {
      void conversations.refresh(true);
    }, [conversations.refresh]),
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top']}>
      <View className="px-[18px] py-2">
        <Text className="text-2xl font-bold">{t('chat.title')}</Text>
      </View>
      {conversations.status === 'loading' ? (
        <View>
          {[0, 1, 2, 3, 4].map((key) => (
            <ConversationRowSkeleton key={key} />
          ))}
        </View>
      ) : conversations.status === 'error' ? (
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <Text className="text-center text-muted-foreground">{t('chat.loadError')}</Text>
          <Button variant="outline" size="sm" onPress={() => void conversations.refresh()}>
            <RefreshCw size={16} color={palette.accent} />
            <Text>{t('chat.retry')}</Text>
          </Button>
        </View>
      ) : (
        <FlatList
          data={conversations.items}
          keyExtractor={(c) => c.id}
          renderItem={({ item }) => (
            <ConversationRow
              conversation={item}
              onPress={() => router.push({ pathname: '/chat/[conversationId]', params: { conversationId: item.id } })}
            />
          )}
          onEndReached={() => void conversations.loadMore()}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={conversations.refreshing} onRefresh={() => void conversations.refresh()} tintColor={palette.accent} />}
          contentContainerClassName="grow pb-8"
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center gap-3 px-8">
              <MessageCircle size={40} color={palette.accent} />
              <Text className="text-center text-muted-foreground">{t('chat.empty')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
