import { Image } from 'expo-image';
import { RotateCw, Video } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CallStatus, MessageKind } from '@repo/core';
import { GradientFill } from '@/shared/ui/gradient';
import { Text } from '@/shared/ui/text';

import { dayLabel, durationLabel, timeLabel } from '../format';
import type { ChatItem } from '../hooks/use-conversation';
import { VoiceBubble } from './voice-bubble';
import { COLORS } from '@/shared/theme/colors';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

const PHOTO_SIZE = 220;
/** A tall GIF keeps its aspect ratio within this height. */
const GIF_MAX_HEIGHT = 300;
const LONG_PRESS_MS = 350;

function gifSize(width: number, height: number) {
  if (width <= 0 || height <= 0) return { width: PHOTO_SIZE, height: PHOTO_SIZE };
  const scaled = (PHOTO_SIZE * height) / width;
  return scaled <= GIF_MAX_HEIGHT
    ? { width: PHOTO_SIZE, height: scaled }
    : { width: (GIF_MAX_HEIGHT * width) / height, height: GIF_MAX_HEIGHT };
}

export function DaySeparator({ iso }: { iso: string }) {
  const { t } = useTranslation();
  return (
    <View className="items-center py-3">
      <Text className="overflow-hidden rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold text-muted-foreground">
        {dayLabel(iso, t)}
      </Text>
    </View>
  );
}

/** CHA-114: a call log as a centred row with the time; never unsendable. The caller's own missed call reads "No answer". */
function CallRow({ item }: { item: ChatItem }) {
  const { t } = useTranslation();
  const palette = useThemeColors();
  const status = item.call?.status;
  const missed =
    status === CallStatus.MISSED || status === CallStatus.DECLINED || status === CallStatus.CANCELLED;
  const label =
    status === CallStatus.MISSED
      ? t(item.mine ? 'chat.callLog.noAnswer' : 'chat.callLog.missed')
      : status === CallStatus.DECLINED
        ? t('chat.callLog.declined')
        : status === CallStatus.CANCELLED
          ? t('chat.callLog.cancelled')
          : item.call?.durationS
            ? t('chat.callLog.ended', { duration: durationLabel(item.call.durationS * 1000) })
            : t('chat.callLog.endedShort');
  return (
    <View className="items-center px-4 py-2">
      <View className="flex-row items-center gap-2 rounded-full bg-muted px-4 py-2">
        <Video size={16} color={missed && !item.mine ? COLORS.pass : palette.muted} />
        <Text className={`text-sm font-semibold ${missed && !item.mine ? 'text-pass' : 'text-foreground'}`}>
          {label}
        </Text>
        <Text className="text-xs text-muted-foreground">{timeLabel(item.createdAt)}</Text>
      </View>
    </View>
  );
}

/**
 * One message. Mine on the right in brand colour, theirs on the left. A pending send is
 * dimmed; a failed one offers a tap to retry; "Seen" sits under my newest read message.
 * Text, photo, GIF or voice note; an unsent message is an italic placeholder (CHA-91).
 * `onLongPress` opens the unsend menu (CHA-94), given only for my unsendable messages.
 * A `CALL` message is a centred call log row (CHA-114).
 */
export function MessageBubble({
  item,
  seen,
  onRetry,
  onOpenPhoto,
  voiceUrl,
  onLongPress,
}: {
  item: ChatItem;
  seen: boolean;
  onRetry: () => void;
  onOpenPhoto: (url: string) => void;
  /** NOL-78: a still-signed URL for a voice note. */
  voiceUrl: (key: string) => Promise<string | null>;
  onLongPress?: () => void;
}) {
  const { t } = useTranslation();
  const palette = useThemeColors();
  if (item.kind === MessageKind.CALL) return <CallRow item={item} />;
  const failed = item.state === 'failed';
  const waiting = item.state === 'pending' || item.state === 'sending';
  const align = item.mine ? 'items-end' : 'items-start';

  const holdable = (content: ReactNode) =>
    onLongPress ? (
      <Pressable onLongPress={onLongPress} delayLongPress={LONG_PRESS_MS}>
        {content}
      </Pressable>
    ) : (
      content
    );

  const gif = item.gif;
  const body = item.unsent ? (
    <View className="max-w-[76%] rounded-[20px] border border-border px-3.5 py-2.5">
      <Text className="text-base italic text-muted-foreground">{t('chat.unsent')}</Text>
    </View>
  ) : item.kind === MessageKind.GIF && gif ? (
    holdable(
      <Image
        source={{ uri: gif.url }}
        placeholder={{ uri: gif.stillUrl }}
        style={{
          ...gifSize(gif.width, gif.height),
          borderRadius: 18,
          opacity: waiting ? 0.6 : 1,
          backgroundColor: palette.surface2,
        }}
        contentFit="cover"
        accessibilityLabel={gif.title}
      />,
    )
  ) : item.kind === MessageKind.VOICE ? (
    holdable(<VoiceBubble item={item} waiting={waiting} voiceUrl={voiceUrl} />)
  ) : item.kind === MessageKind.PHOTO && item.photoUrl ? (
    <Pressable
      onPress={() => item.photoUrl && onOpenPhoto(item.photoUrl)}
      onLongPress={onLongPress}
      delayLongPress={LONG_PRESS_MS}
      disabled={waiting}
      aria-label={t('chat.openPhoto')}
    >
      <Image
        source={{ uri: item.photoUrl }}
        style={{ width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: 18, opacity: waiting ? 0.6 : 1 }}
        contentFit="cover"
        transition={150}
      />
      {waiting && item.uploadProgress != null ? (
        <View
          className="absolute inset-x-4 bottom-4 h-1.5 overflow-hidden rounded-full bg-white/40"
          aria-label={t('chat.uploadingPhoto', { percent: Math.round(item.uploadProgress * 100) })}
        >
          <View
            className="h-full rounded-full bg-white"
            style={{ width: `${Math.round(item.uploadProgress * 100)}%` }}
          />
        </View>
      ) : waiting ? (
        <View className="absolute inset-0 items-center justify-center">
          <ActivityIndicator color={COLORS.white} />
        </View>
      ) : null}
    </Pressable>
  ) : (
    <Pressable
      className={`max-w-[76%] overflow-hidden rounded-[20px] px-3.5 py-2.5 ${item.mine ? 'rounded-br-md' : 'rounded-bl-md border border-border bg-card'} ${waiting ? 'opacity-60' : ''}`}
      onLongPress={onLongPress}
      delayLongPress={LONG_PRESS_MS}
      disabled={!onLongPress}
    >
      {item.mine ? <GradientFill kind="plum" style={{ borderRadius: 0 }} /> : null}
      <Text className={`text-[15px] leading-5 ${item.mine ? 'text-white' : 'text-foreground'}`}>
        {item.text}
      </Text>
    </Pressable>
  );

  return (
    <View className={`px-3.5 py-1 ${align}`}>
      {failed ? (
        <Pressable className={`gap-1 ${align}`} onPress={onRetry} aria-label={t('common.retry')}>
          {body}
          <View className="flex-row items-center gap-1">
            <RotateCw size={12} color={COLORS.pass} />
            <Text className="text-xs text-pass">{t('chat.failed')}</Text>
          </View>
        </Pressable>
      ) : (
        body
      )}
      {!failed && (seen || item.state === 'sending') ? (
        <Text className="mt-0.5 text-[11px] text-muted-foreground">
          {seen ? t('chat.seen') : t('chat.sending')}
        </Text>
      ) : null}
    </View>
  );
}
