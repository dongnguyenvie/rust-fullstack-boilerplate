import { Image } from 'expo-image';
import { RotateCw } from 'lucide-react-native';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { dayLabel } from './format';
import type { ChatItem } from './use-conversation';

const PHOTO_SIZE = 220;

export function DaySeparator({ iso }: { iso: string }) {
  const { t } = useTranslation();
  return (
    <View className="items-center py-3">
      <Text className="text-xs font-semibold uppercase text-muted-foreground">{dayLabel(iso, t)}</Text>
    </View>
  );
}

/**
 * One message. Mine on the right in brand colour, theirs on the left. A pending send is
 * dimmed; a failed one offers a tap to retry; "Seen" sits under my newest read message.
 */
export function MessageBubble({
  item,
  seen,
  onRetry,
  onOpenPhoto,
}: {
  item: ChatItem;
  seen: boolean;
  onRetry: () => void;
  onOpenPhoto: (url: string) => void;
}) {
  const { t } = useTranslation();
  const failed = item.state === 'failed';
  const waiting = item.state === 'pending' || item.state === 'sending';
  const align = item.mine ? 'items-end' : 'items-start';

  const body =
    item.kind === 'PHOTO' && item.photoUrl ? (
      <Pressable onPress={() => item.photoUrl && onOpenPhoto(item.photoUrl)} disabled={waiting} aria-label={t('chat.openPhoto')}>
        <Image
          source={{ uri: item.photoUrl }}
          style={{ width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: 18, opacity: waiting ? 0.6 : 1 }}
          contentFit="cover"
          transition={150}
        />
        {waiting ? (
          <View className="absolute inset-0 items-center justify-center">
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : null}
      </Pressable>
    ) : (
      <View className={`max-w-[78%] rounded-3xl px-4 py-2.5 ${item.mine ? 'rounded-br-md bg-brand' : 'rounded-bl-md bg-muted'} ${waiting ? 'opacity-60' : ''}`}>
        <Text className={`text-base ${item.mine ? 'text-white' : 'text-foreground'}`}>{item.text}</Text>
      </View>
    );

  return (
    <View className={`px-4 py-0.5 ${align}`}>
      {failed ? (
        <Pressable className={`gap-1 ${align}`} onPress={onRetry} aria-label={t('chat.retry')}>
          {body}
          <View className="flex-row items-center gap-1">
            <RotateCw size={12} color="#F06795" />
            <Text className="text-xs text-pass">{t('chat.failed')}</Text>
          </View>
        </Pressable>
      ) : (
        body
      )}
      {!failed && (seen || item.state === 'sending') ? (
        <Text className="mt-0.5 text-xs text-muted-foreground">{seen ? t('chat.seen') : t('chat.sending')}</Text>
      ) : null}
    </View>
  );
}
