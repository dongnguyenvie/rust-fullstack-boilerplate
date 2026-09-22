import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, RefreshCw } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  Avatar,
  chatErrorKey,
  closeConversation,
  Composer,
  DaySeparator,
  ImageViewer,
  MessageBubble,
  pickChatPhoto,
  TypingDots,
  useConversation,
} from '@/features/chat';
import { Toast, useToast } from '@/features/discover';
import { ProfileSheet } from '@/features/profile-card';

const BRAND = '#7444C0';

function sameDay(a: string, b: string) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

/**
 * One conversation (CHA-5..19): newest at the bottom, older pages on scroll up, photo
 * messages, typing and "Seen". A closed conversation (CHA-24..29) leaves silently.
 */
export default function ConversationScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const chat = useConversation(conversationId, (code) => toast.show(t(chatErrorKey(code))));
  const [profileOpen, setProfileOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/chat'));

  useEffect(() => {
    if (!chat.closed) return;
    closeConversation({ conversationId });
    leave();
  }, [chat.closed]);

  const other = chat.conversation?.other;
  const name = other?.firstName ?? '';

  const choosePhoto = async () => {
    const image = await pickChatPhoto();
    if (image) chat.sendPhoto(image);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-row items-center gap-2 border-b border-border px-2 pb-2 pt-1">
        <Pressable className="size-10 items-center justify-center" onPress={leave} hitSlop={8} aria-label={t('chat.back')}>
          <ChevronLeft size={28} color={BRAND} />
        </Pressable>
        <Pressable
          className="flex-1 flex-row items-center gap-3"
          onPress={() => setProfileOpen(true)}
          disabled={!other}
          aria-label={t('chat.viewProfile', { name })}
        >
          <Avatar url={other?.photos[0]?.url} size={40} />
          <Text className="flex-1 text-lg font-bold" numberOfLines={1}>
            {name}
          </Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView behavior="padding" className="flex-1">
        {chat.status === 'loading' ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={BRAND} />
          </View>
        ) : chat.status === 'error' ? (
          <View className="flex-1 items-center justify-center gap-3 px-8">
            <Text className="text-center text-muted-foreground">{t('chat.messagesError')}</Text>
            <Button variant="outline" size="sm" onPress={() => void chat.reload()}>
              <RefreshCw size={16} color={BRAND} />
              <Text>{t('chat.retry')}</Text>
            </Button>
          </View>
        ) : (
          <FlatList
            inverted
            data={chat.items}
            keyExtractor={(item) => item.key}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="py-2"
            onEndReached={() => void chat.loadOlder()}
            onEndReachedThreshold={0.4}
            ListHeaderComponent={chat.otherTyping ? <TypingDots /> : undefined}
            ListFooterComponent={chat.loadingOlder ? <ActivityIndicator className="py-3" color={BRAND} /> : undefined}
            ListEmptyComponent={
              <View className="items-center gap-3 px-8 py-16">
                <Avatar url={other?.photos[0]?.url} size={96} />
                <Text className="text-center text-muted-foreground">{t('chat.conversationEmpty', { name })}</Text>
              </View>
            }
            renderItem={({ item, index }) => {
              const older = chat.items[index + 1];
              const separator = older ? !sameDay(older.createdAt, item.createdAt) : !chat.hasOlder;
              return (
                <View>
                  {separator ? <DaySeparator iso={item.createdAt} /> : null}
                  <MessageBubble item={item} seen={item.key === chat.seenKey} onRetry={() => chat.retry(item.key)} onOpenPhoto={setPhoto} />
                </View>
              );
            }}
          />
        )}
        <Composer onSend={chat.sendText} onPhoto={() => void choosePhoto()} onTyping={chat.notifyTyping} />
      </KeyboardAvoidingView>

      <Toast message={toast.message} />
      <ImageViewer url={photo} onClose={() => setPhoto(null)} />
      {other ? <ProfileSheet profile={other} open={profileOpen} onClose={() => setProfileOpen(false)} /> : null}
    </SafeAreaView>
  );
}
