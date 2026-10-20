import { Camera, Mic, Video } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MessageKind, CallStatus } from '@repo/core';
import { Avatar } from '@/components/ui/avatar';
import { GradientFill } from '@/components/ui/gradient';
import { Skeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/lib/use-theme-colors';
import type { Conversation } from './types';
import { rowTimeLabel, unreadLabel } from './format';

/** CHA-22: photo, first name, last message preview, time and unread count. */
export function ConversationRow({
  conversation,
  onPress,
}: {
  conversation: Conversation;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const last = conversation.lastMessage;
  const name = conversation.other?.firstName ?? t('chat.someone');
  const unread = conversation.unreadCount > 0;
  const unsent = !!last?.unsentAt;
  const call = last?.kind === MessageKind.CALL;
  const preview = !last
    ? ''
    : call
      ? t(
          last.call?.status !== CallStatus.MISSED
            ? 'chat.callPreview'
            : last.mine
              ? 'chat.noAnswerCallPreview'
              : 'chat.missedCallPreview',
        )
      : last.kind === MessageKind.PHOTO
        ? t('chat.photoPreview')
        : last.kind === MessageKind.GIF
          ? t('chat.gifPreview')
          : last.kind === MessageKind.VOICE
            ? t('chat.voicePreview')
            : (last.text ?? '');
  // An icon, not an emoji in the string: the app font has no emoji glyphs and iOS drew a missing-glyph box.
  const Icon = call
    ? Video
    : last?.kind === MessageKind.PHOTO
      ? Camera
      : last?.kind === MessageKind.VOICE
        ? Mic
        : null;
  return (
    <Pressable
      className="flex-row items-center gap-3 px-[18px] py-2.5 active:bg-muted/60"
      onPress={onPress}
      aria-label={name}
    >
      <Avatar
        url={conversation.other?.photos[0]?.url}
        size={52}
        online={conversation.other?.recentlyActive}
      />
      <View className="flex-1 gap-0.5">
        <Text className="text-[15px] font-bold" numberOfLines={1}>
          {name}
        </Text>
        {unsent ? (
          <Text className="text-[13px] italic text-muted-foreground" numberOfLines={1}>
            {t('chat.unsent')}
          </Text>
        ) : (
          <View className="flex-row items-center gap-1">
            {Icon ? <Icon size={14} color={unread ? colors.ink : colors.muted} /> : null}
            <Text
              className={`shrink text-[13px] ${unread ? 'font-bold text-foreground' : 'text-muted-foreground'}`}
              numberOfLines={1}
            >
              {last?.mine && !call ? t('chat.youPrefix', { text: preview }) : preview}
            </Text>
          </View>
        )}
      </View>
      <View className="items-end gap-1">
        {conversation.lastMessageAt ? (
          <Text className="text-[11px] text-muted-foreground">
            {rowTimeLabel(conversation.lastMessageAt)}
          </Text>
        ) : null}
        {unread ? (
          <View className="h-5 min-w-5 items-center justify-center overflow-hidden rounded-full px-1.5">
            <GradientFill />
            <Text className="text-[11px] font-extrabold text-white">
              {unreadLabel(conversation.unreadCount)}
            </Text>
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
