import { Image } from 'expo-image';
import { User } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { GradientFill } from '@/components/ui/gradient';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { usePalette } from '@/features/profile-card';
import type { Conversation } from './conversations-store';
import { rowTimeLabel, unreadLabel } from './format';

/** A round photo; `online` adds the green recently-active dot (DIS-81) at the bottom right. */
export function Avatar({ url, size, online }: { url?: string | null; size: number; online?: boolean | null }) {
  const palette = usePalette();
  return (
    <View style={{ width: size, height: size }}>
      <View className="flex-1 items-center justify-center overflow-hidden rounded-full bg-muted">
        {url ? (
          <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
        ) : (
          <User size={size / 2.2} color={palette.muted} />
        )}
      </View>
      {online ? <View className="absolute bottom-px right-px size-3 rounded-full border-2 border-background bg-like" /> : null}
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
      ? t(last.call?.status !== 'MISSED' ? 'chat.callPreview' : last.mine ? 'chat.noAnswerCallPreview' : 'chat.missedCallPreview')
      : last.kind === 'PHOTO'
      ? t('chat.photoPreview')
      : last.kind === 'GIF'
        ? t('chat.gifPreview')
        : last.kind === 'VOICE'
          ? t('chat.voicePreview')
          : (last.text ?? '');
  return (
    <Pressable className="flex-row items-center gap-3 px-[18px] py-2.5 active:bg-muted/60" onPress={onPress} aria-label={name}>
      <Avatar url={conversation.other?.photos[0]?.url} size={52} online={conversation.other?.recentlyActive} />
      <View className="flex-1 gap-0.5">
        <Text className="text-[15px] font-bold" numberOfLines={1}>
          {name}
        </Text>
        {unsent ? (
          <Text className="text-[13px] italic text-muted-foreground" numberOfLines={1}>
            {t('chat.unsent')}
          </Text>
        ) : (
          <Text className={`text-[13px] ${unread ? 'font-bold text-foreground' : 'text-muted-foreground'}`} numberOfLines={1}>
            {last?.mine && !call ? t('chat.youPrefix', { text: preview }) : preview}
          </Text>
        )}
      </View>
      <View className="items-end gap-1">
        {conversation.lastMessageAt ? <Text className="text-[11px] text-muted-foreground">{rowTimeLabel(conversation.lastMessageAt)}</Text> : null}
        {unread ? (
          <View className="h-5 min-w-5 items-center justify-center overflow-hidden rounded-full px-1.5">
            <GradientFill />
            <Text className="text-[11px] font-extrabold text-white">{unreadLabel(conversation.unreadCount)}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

export function ConversationRowSkeleton() {
  return (
    <View className="flex-row items-center gap-3 px-[18px] py-2.5">
      <Skeleton className="size-[52px] rounded-full" />
      <View className="flex-1 gap-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-48" />
      </View>
    </View>
  );
}
