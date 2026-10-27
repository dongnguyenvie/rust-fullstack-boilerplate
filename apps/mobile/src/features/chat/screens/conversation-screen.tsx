import { useIsFocused, useRouter } from 'expo-router';
import { ChevronLeft, EllipsisVertical, RefreshCw, Video } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReportContext, MessageKind } from '@repo/core';
import { KeyboardView } from '@/shared/components/keyboard-view';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { Text } from '@/shared/ui/text';
import {
  useSetVideoCalls,
  useStartCall,
  useVideoCalls,
  VideoCallBanner,
  VideoCallsSwitch,
} from '@/features/calls';
import { closeConversation } from '../conversations-store';
import { Composer, type ComposerDraft } from '../components/composer';
import { DaySeparator, MessageBubble } from '../components/message-bubble';
import { GifPicker } from '../components/gif-picker';
import { Icebreakers } from '../components/icebreakers';
import { ImageViewer } from '../components/image-viewer';
import { pickChatPhoto } from '../photo';
import { TypingDots } from '../components/typing-dots';
import { UnsendMenu } from '../components/unsend-menu';
import { useConfirmSend } from '../hooks/use-confirm-send';
import { useConversation, type ChatItem } from '../hooks/use-conversation';
import { VoicePlayerHost } from '../voice-player-host';
import { useToast } from '@/shared/components/toast';
import { ProfileSheet } from '@/features/profile-card';
import { SafetyMenu, useSafetyFlow } from '@/features/safety';
import { errorMessage, type Result } from '@/core/graphql';
import { routes } from '@/core/navigation/routes';
import { useThemeColors } from '@/shared/theme/use-theme-colors';

function sameDay(a: string, b: string) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

/** CHA-94: my own sent message, not unsent yet, still inside its 15 minutes. A call log is never unsendable (CHA-114). */
function canUnsend(item: ChatItem) {
  return (
    item.kind !== MessageKind.CALL &&
    item.mine &&
    !!item.id &&
    !item.unsent &&
    !!item.unsendableUntil &&
    Date.now() < Date.parse(item.unsendableUntil)
  );
}

/**
 * One conversation (CHA-5..19): newest at the bottom, older pages on scroll up, photo,
 * GIF and voice messages (CHA-70..85), unsend on long press (CHA-94), typing and "Seen". A closed conversation (CHA-24..29) leaves silently.
 * The header menu reports or blocks the other member (SAF-1, SAF-9) and holds my video call
 * switch; the call button shows once both switches are on (CHA-100, CHA-101).
 */
export function ConversationScreen({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const colors = useThemeColors();
  const toast = useToast();
  const showError = (code: string) => toast.show(errorMessage(t, 'chat', { code }));
  /** `NOT_FOUND` is the closed conversation: `chat.closed` leaves, there is nothing to say. */
  const showSendResult = (result: Result) => {
    if (!result.ok && result.error.code !== 'NOT_FOUND') toast.show(errorMessage(t, 'chat', result.error));
  };
  const chat = useConversation(conversationId);
  const [profileOpen, setProfileOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [draft, setDraft] = useState<ComposerDraft | null>(null);
  const [gifsOpen, setGifsOpen] = useState(false);
  const [unsendId, setUnsendId] = useState<string | null>(null);
  const focused = useIsFocused();
  const call = useStartCall();
  const { setVideoCalls } = useSetVideoCalls();
  const showCallResult = (result: Result) => {
    if (!result.ok) toast.show(errorMessage(t, 'calls', result.error));
  };
  const videoCalls = useVideoCalls(conversationId, chat.conversation?.videoCalls);
  const fill = (text: string) => setDraft((current) => ({ text, seq: (current?.seq ?? 0) + 1 }));

  const leave = () => (router.canGoBack() ? router.back() : router.replace(routes.chats));
  // Blocking closes the conversation, which leaves through the effect below.
  const safety = useSafetyFlow();

  useEffect(() => {
    // A report closes the conversation at once; stay behind its confirmation (or the call screen on top) until it closes.
    if (!chat.closed || safety.reporting || !focused) return;
    closeConversation({ conversationId });
    leave();
  }, [chat.closed, safety.reporting, focused]);

  const other = chat.conversation?.other;
  const name = other?.firstName ?? '';
  const target = other
    ? {
        userId: other.userId,
        matchId: chat.conversation?.matchId,
        conversationId,
        name,
        context: ReportContext.CHAT,
      }
    : null;
  useConfirmSend({
    confirming: chat.confirming,
    name,
    onEdit: () => {
      const text = chat.editConfirming();
      if (text) fill(text);
    },
    onSend: () => void chat.sendAnyway().then(showSendResult),
  });

  const choosePhoto = async () => {
    const image = await pickChatPhoto();
    if (image) showSendResult(await chat.sendPhoto(image));
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-row items-center gap-2.5 border-b border-border px-2 pb-2.5 pt-1.5">
        <Pressable
          className="size-9 items-center justify-center"
          onPress={leave}
          hitSlop={8}
          aria-label={t('common.back')}
        >
          <ChevronLeft size={26} color={colors.ink2} />
        </Pressable>
        <Pressable
          className="flex-1 flex-row items-center gap-2.5"
          onPress={() => setProfileOpen(true)}
          disabled={!other}
          aria-label={t('chat.viewProfile', { name })}
        >
          <Avatar url={other?.photos[0]?.url} size={38} />
          <View className="flex-1">
            <Text className="text-[15px] font-bold" numberOfLines={1}>
              {name}
            </Text>
            {other?.recentlyActive ? (
              <Text className="text-[11px] font-bold text-like" numberOfLines={1}>
                {`● ${t('profileCard.recentlyActive')}`}
              </Text>
            ) : null}
          </View>
        </Pressable>
        {videoCalls.unlocked ? (
          <Pressable
            className="size-[38px] items-center justify-center rounded-full border border-border bg-card"
            onPress={() => void call.start(conversationId).then(showCallResult)}
            disabled={!other || call.pending}
            hitSlop={6}
            aria-label={t('calls.start', { name })}
          >
            {call.pending ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Video size={18} color={colors.ink2} />
            )}
          </Pressable>
        ) : null}
        <Pressable
          className="size-[38px] items-center justify-center"
          onPress={() => setMenu(true)}
          disabled={!other || safety.pending}
          hitSlop={6}
          aria-label={t('safety.menu.open')}
        >
          {safety.pending ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <EllipsisVertical size={20} color={colors.ink2} />
          )}
        </Pressable>
      </View>

      <VideoCallBanner
        conversationId={conversationId}
        name={name}
        visible={!!other && videoCalls.theirs && !videoCalls.mine}
        onTurnOn={() => void setVideoCalls(conversationId, videoCalls, true).then(showCallResult)}
      />

      <KeyboardView>
        {chat.status === 'loading' ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : chat.status === 'error' ? (
          <View className="flex-1 items-center justify-center gap-3 px-8">
            <Text className="text-center text-muted-foreground">{t('chat.messagesError')}</Text>
            <Button variant="outline" size="sm" onPress={() => void chat.reload()}>
              <RefreshCw size={16} color={colors.primary} />
              <Text>{t('common.retry')}</Text>
            </Button>
          </View>
        ) : (
          <FlatList
            inverted
            data={chat.items}
            keyExtractor={(item) => item.key}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="py-3"
            onEndReached={() => void chat.loadOlder()}
            onEndReachedThreshold={0.4}
            ListHeaderComponent={chat.otherTyping ? <TypingDots /> : undefined}
            ListFooterComponent={
              chat.loadingOlder ? <ActivityIndicator className="py-3" color={colors.primary} /> : undefined
            }
            ListEmptyComponent={
              <View className="items-center gap-3 px-8 py-16">
                <Avatar url={other?.photos[0]?.url} size={96} />
                <Text className="text-center text-muted-foreground">
                  {t('chat.conversationEmpty', { name })}
                </Text>
                <Icebreakers conversationId={conversationId} onPick={fill} />
              </View>
            }
            renderItem={({ item, index }) => {
              const older = chat.items[index + 1];
              const separator = older ? !sameDay(older.createdAt, item.createdAt) : !chat.hasOlder;
              return (
                <View>
                  {separator ? <DaySeparator iso={item.createdAt} /> : null}
                  <MessageBubble
                    item={item}
                    seen={item.key === chat.seenKey}
                    onRetry={() => void chat.retry(item.key).then(showSendResult)}
                    onOpenPhoto={setPhoto}
                    voiceUrl={chat.voiceUrl}
                    onLongPress={
                      canUnsend(item) ? () => item.id && canUnsend(item) && setUnsendId(item.id) : undefined
                    }
                  />
                </View>
              );
            }}
          />
        )}
        <Composer
          onSend={(text) => void chat.sendText(text).then(showSendResult)}
          onPhoto={() => void choosePhoto()}
          onGif={() => setGifsOpen(true)}
          onVoice={(voice) => void chat.sendVoice(voice).then(showSendResult)}
          onError={showError}
          onTyping={chat.notifyTyping}
          draft={draft}
        />
      </KeyboardView>

      <GifPicker
        open={gifsOpen}
        onClose={() => setGifsOpen(false)}
        onPick={(gif) => void chat.sendGif(gif).then(showSendResult)}
      />
      <UnsendMenu
        messageId={unsendId}
        onClose={() => setUnsendId(null)}
        onUnsend={(id) => void chat.unsend(id).then(showSendResult)}
      />
      <VoicePlayerHost />
      <ImageViewer url={photo} onClose={() => setPhoto(null)} />
      {other ? (
        <ProfileSheet profile={other} open={profileOpen} onClose={() => setProfileOpen(false)} />
      ) : null}
      <SafetyMenu
        open={menu}
        name={name}
        onClose={() => setMenu(false)}
        onReport={() => {
          setMenu(false);
          if (target) safety.askReport(target);
        }}
        onBlock={() => {
          setMenu(false);
          if (target) void safety.askBlock(target);
        }}
      >
        <VideoCallsSwitch
          enabled={videoCalls.mine}
          onChange={(enabled) => void setVideoCalls(conversationId, videoCalls, enabled).then(showCallResult)}
        />
      </SafetyMenu>
      {safety.element}
    </SafeAreaView>
  );
}
