import { ImagePlus, SendHorizontal } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

const BRAND = '#7444C0';
/** CHA-6. */
export const TEXT_MAX = 1000;

/** Text put into the field from outside (an icebreaker, CHA-50, or "Edit", CHA-61); a new `seq` applies it again. */
export type ComposerDraft = { text: string; seq: number };

/** Text field with send, and a photo button (CHA-5). */
export function Composer({
  onSend,
  onPhoto,
  onTyping,
  draft,
}: {
  onSend: (text: string) => void;
  onPhoto: () => void;
  onTyping: (text: string) => void;
  draft?: ComposerDraft | null;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const trimmed = text.trim();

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

  return (
    <View className="flex-row items-end gap-2 border-t border-border bg-background px-3 py-2">
      <Pressable className="size-11 items-center justify-center" onPress={onPhoto} hitSlop={6} aria-label={t('chat.sendPhoto')}>
        <ImagePlus size={24} color={BRAND} />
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
      <Pressable
        className={`size-11 items-center justify-center rounded-full ${trimmed ? 'bg-brand' : 'bg-muted'}`}
        onPress={send}
        disabled={!trimmed}
        aria-label={t('chat.send')}
      >
        <SendHorizontal size={20} color={trimmed ? '#FFFFFF' : '#757E90'} />
      </Pressable>
    </View>
  );
}
