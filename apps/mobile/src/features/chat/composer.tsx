import { ChevronLeft, ImagePlus, Mic, SendHorizontal } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View, type GestureResponderEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { durationLabel } from './format';
import { useVoiceRecorder, type RecordedVoice } from './use-voice-recorder';

const BRAND = '#7444C0';
const PASS = '#F06795';
/** CHA-6. */
export const TEXT_MAX = 1000;
/** CHA-85: sliding the held mic this far left cancels the recording. */
const CANCEL_DX = 100;

/** Text put into the field from outside (an icebreaker, CHA-50, or "Edit", CHA-61); a new `seq` applies it again. */
export type ComposerDraft = { text: string; seq: number };

/**
 * Text field with send, photo and GIF buttons (CHA-5, CHA-75). With an empty field the send
 * button is a mic: hold to record a voice note, release to send, slide left to cancel (CHA-85).
 */
export function Composer({
  onSend,
  onPhoto,
  onGif,
  onVoice,
  onError,
  onTyping,
  draft,
}: {
  onSend: (text: string) => void;
  onPhoto: () => void;
  onGif: () => void;
  onVoice: (voice: RecordedVoice) => void;
  onError: (code: string) => void;
  onTyping: (text: string) => void;
  draft?: ComposerDraft | null;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const trimmed = text.trim();
  const voice = useVoiceRecorder({ onDone: onVoice, onError });
  const [slide, setSlide] = useState(0);
  const slideRef = useRef(0);
  const startX = useRef(0);
  const cancelling = slide <= -CANCEL_DX;

  useEffect(() => {
    if (!draft) return;
    setText(draft.text.slice(0, TEXT_MAX));
    onTyping(draft.text);
  }, [draft]);

  const send = () => {
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  };

  const moveSlide = (dx: number) => {
    slideRef.current = dx;
    setSlide(dx);
  };

  // Plain responder events: the hold must survive the field turning into the recording bar.
  const micHandlers = {
    onStartShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      startX.current = e.nativeEvent.pageX;
      moveSlide(0);
      void voice.start();
    },
    onResponderMove: (e: GestureResponderEvent) => moveSlide(Math.min(0, e.nativeEvent.pageX - startX.current)),
    onResponderRelease: () => {
      void voice.finish(slideRef.current <= -CANCEL_DX ? 'cancel' : 'send');
      moveSlide(0);
    },
    onResponderTerminate: () => {
      void voice.finish('cancel');
      moveSlide(0);
    },
  };

  return (
    <View className="flex-row items-end gap-2 border-t border-border bg-background px-3 py-2">
      <View className="flex-1 flex-row items-end gap-2">
        {voice.recording ? (
          <View className="min-h-11 flex-1 flex-row items-center gap-3 px-2">
            <View className="size-2.5 rounded-full bg-pass" />
            <Text className="text-base tabular-nums text-foreground">{durationLabel(voice.elapsedMs)}</Text>
            <View className="flex-1 flex-row items-center justify-center gap-1">
              <ChevronLeft size={16} color={cancelling ? PASS : '#757E90'} />
              <Text className={`text-sm ${cancelling ? 'font-semibold text-pass' : 'text-muted-foreground'}`}>
                {cancelling ? t('chat.releaseToCancel') : t('chat.slideToCancel')}
              </Text>
            </View>
          </View>
        ) : (
          <>
            <Pressable className="size-11 items-center justify-center" onPress={onPhoto} hitSlop={6} aria-label={t('chat.sendPhoto')}>
              <ImagePlus size={24} color={BRAND} />
            </Pressable>
            <Pressable className="h-11 items-center justify-center" onPress={onGif} hitSlop={6} aria-label={t('chat.sendGif')}>
              <View className="rounded-md border-2 border-brand px-1">
                <Text className="text-xs font-extrabold text-brand">{t('chat.gifLabel')}</Text>
              </View>
            </Pressable>
            <TextInput
              className="max-h-32 min-h-11 flex-1 rounded-3xl bg-muted px-4 py-2.5 text-base text-foreground"
              placeholder={t('chat.placeholder')}
              placeholderTextColor="#757E90"
              value={text}
              onChangeText={(next) => {
                setText(next);
                onTyping(next);
              }}
              maxLength={TEXT_MAX}
              multiline
            />
          </>
        )}
      </View>
      {trimmed ? (
        <Pressable className="size-11 items-center justify-center rounded-full bg-brand" onPress={send} aria-label={t('chat.send')}>
          <SendHorizontal size={20} color="#FFFFFF" />
        </Pressable>
      ) : (
        <View
          {...micHandlers}
          className={`size-11 items-center justify-center rounded-full ${voice.recording ? (cancelling ? 'bg-pass' : 'bg-brand') : 'bg-muted'}`}
          style={{ transform: [{ translateX: Math.max(slide, -CANCEL_DX * 1.2) }, { scale: voice.recording ? 1.15 : 1 }] }}
          role="button"
          aria-label={t('chat.holdToRecord')}
        >
          <Mic size={22} color={voice.recording ? '#FFFFFF' : BRAND} />
        </View>
      )}
    </View>
  );
}
