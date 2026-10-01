import { Image } from 'expo-image';
import { User } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import type { Conversation } from './conversations-store';
import { rowTimeLabel, unreadLabel } from './format';

export function Avatar({ url, size }: { url?: string | null; size: number }) {
  return (
    <View className="items-center justify-center overflow-hidden rounded-full bg-muted" style={{ width: size, height: size }}>
      {url ? (
        <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
      ) : (
        <User size={size / 2.2} color="#757E90" />
      )}
    </View>
  );
}

/** CHA-22: photo, first name, last message preview, time and unread count. */
export function ConversationRow({ conversation, onPress }: { conversation: Conversation; onPress: () => void }) {
  const { t } = useTranslation();
  const last = conversation.lastMessage;
  const name = conversation.other?.firstName ?? t('chat.someone');
  const unread = conversation.unreadCount > 0;
  const unsent = !!last?.unsentAt;
  const call = last?.kind === 'CALL';
  const preview = !last
    ? ''
    : call
      ? t(last.call?.status === 'MISSED' ? 'chat.missedCallPreview' : 'chat.callPreview')
      : last.kind === 'PHOTO'
      ? t('chat.photoPreview')
      : last.kind === 'GIF'
        ? t('chat.gifPreview')
        : last.kind === 'VOICE'
          ? t('chat.voicePreview')
          : (last.text ?? '');
  return (
    <Pressable className="flex-row items-center gap-3 px-5 py-3 active:bg-muted/60" onPress={onPress} aria-label={name}>
      <Avatar url={conversation.other?.photos[0]?.url} size={56} />
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <Text className={`flex-1 text-base ${unread ? 'font-extrabold' : 'font-semibold'}`} numberOfLines={1}>
            {name}
          </Text>
          {conversation.lastMessageAt ? (
            <Text className={`text-xs ${unread ? 'font-semibold text-brand' : 'text-muted-foreground'}`}>{rowTimeLabel(conversation.lastMessageAt)}</Text>
          ) : null}
        </View>
        <View className="flex-row items-center gap-2">
          {unsent ? (
            <Text className="flex-1 text-sm italic text-muted-foreground" numberOfLines={1}>
              {t('chat.unsent')}
            </Text>
          ) : (
            <Text className={`flex-1 text-sm ${unread ? 'font-semibold text-foreground' : 'text-muted-foreground'}`} numberOfLines={1}>
              {last?.mine && !call ? t('chat.youPrefix', { text: preview }) : preview}
            </Text>
          )}
          {unread ? (
            <View className="h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5">
              <Text className="text-xs font-bold text-white">{unreadLabel(conversation.unreadCount)}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export function ConversationRowSkeleton() {
  return (
    <View className="flex-row items-center gap-3 px-5 py-3">
      <Skeleton className="size-14 rounded-full" />
      <View className="flex-1 gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-48" />
      </View>
    </View>
  );
}
