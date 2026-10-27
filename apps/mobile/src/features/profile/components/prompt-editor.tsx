import { PROFILE_PROMPTS, PROMPT_LIMITS, promptText } from '@repo/core';
import { ArrowDown, ArrowUp, Check, Plus, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/shared/ui/button';
import { useThemeColors } from '@/shared/theme/use-theme-colors';
import { Text } from '@/shared/ui/text';
import { cn } from '@/shared/utils/cn';
import { localContactWarning } from '../field-errors';
import { ProfileField } from './profile-field';

export type PromptAnswer = { key: string; answer: string };

/** PRO-140: the active catalog; prompts already answered are shown disabled. */
function PromptPicker({
  open,
  used,
  onPick,
  onClose,
}: {
  open: boolean;
  used: string[];
  onPick: (key: string) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const colors = useThemeColors();
  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-background" edges={['bottom']}>
        <View className="flex-row items-center justify-between px-5 pb-2 pt-5">
          <Text className="text-xl font-extrabold">{t('profile.edit.prompts.pickTitle')}</Text>
          <Pressable onPress={onClose} aria-label={t('common.close')} hitSlop={8}>
            <X size={22} color={colors.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerClassName="gap-2 px-5 pb-10">
          {PROFILE_PROMPTS.filter((p) => !p.retired).map((prompt) => {
            const taken = used.includes(prompt.key);
            return (
              <Pressable
                key={prompt.key}
                className={cn(
                  'flex-row items-center gap-3 rounded-md border border-input px-4 py-4',
                  taken && 'opacity-50',
                )}
                disabled={taken}
                onPress={() => onPick(prompt.key)}
                aria-disabled={taken}
              >
                <Text className="flex-1 font-semibold">{promptText(prompt.key, i18n.language)}</Text>
                {taken ? <Check size={18} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function IconButton({
  onPress,
  disabled,
  label,
  children,
}: {
  onPress: () => void;
  disabled?: boolean;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      className={cn('size-8 items-center justify-center rounded-full bg-muted', disabled && 'opacity-30')}
      onPress={onPress}
      disabled={disabled}
      aria-label={label}
      hitSlop={4}
    >
      {children}
    </Pressable>
  );
}

/**
 * PRO-144: up to 3 answered prompts with a counter, the contact-info warning while typing,
 * remove and up / down. The list is saved with the rest of the Edit profile form.
 */
export function PromptEditor({
  value,
  onChange,
  errors,
  error,
}: {
  value: PromptAnswer[];
  onChange: (next: PromptAnswer[]) => void;
  /** Server or local errors per row (`prompts.<index>`). */
  errors: Record<number, string | undefined>;
  /** List-level error (INVALID_PROMPT). */
  error?: string | null;
}) {
  const colors = useThemeColors();
  const { t, i18n } = useTranslation();
  const [picking, setPicking] = useState(false);

  const move = (index: number, delta: number) => {
    const next = [...value];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(index + delta, 0, item);
    onChange(next);
  };

  return (
    <View className="gap-4">
      <Text className="text-sm text-muted-foreground">
        {t('profile.edit.prompts.hint', { max: PROMPT_LIMITS.answersMax })}
      </Text>
      {value.map((prompt, index) => (
        <View key={prompt.key} className="gap-2 rounded-md border border-input p-3">
          <View className="flex-row items-center gap-2">
            <Text className="flex-1 font-semibold">{promptText(prompt.key, i18n.language)}</Text>
            <IconButton
              onPress={() => move(index, -1)}
              disabled={index === 0}
              label={t('profile.edit.prompts.moveUp')}
            >
              <ArrowUp size={16} color={colors.muted} />
            </IconButton>
            <IconButton
              onPress={() => move(index, 1)}
              disabled={index === value.length - 1}
              label={t('profile.edit.prompts.moveDown')}
            >
              <ArrowDown size={16} color={colors.muted} />
            </IconButton>
            <IconButton
              onPress={() => onChange(value.filter((_, i) => i !== index))}
              label={t('profile.edit.prompts.remove')}
            >
              <Trash2 size={16} color={colors.muted} />
            </IconButton>
          </View>
          <ProfileField
            label={t('profile.edit.prompts.answer')}
            placeholder={t('profile.edit.prompts.placeholder')}
            value={prompt.answer}
            onChangeText={(answer) => onChange(value.map((p, i) => (i === index ? { ...p, answer } : p)))}
            max={PROMPT_LIMITS.answerMax}
            error={errors[index]}
            warning={localContactWarning(t, prompt.answer)}
            multiline
            className="h-24"
          />
        </View>
      ))}
      {error ? <Text className="text-xs text-pass">{error}</Text> : null}
      {value.length < PROMPT_LIMITS.answersMax ? (
        <Button variant="outline" onPress={() => setPicking(true)}>
          <Plus size={18} color={colors.primary} />
          <Text>{t('profile.edit.prompts.add')}</Text>
        </Button>
      ) : null}
      <PromptPicker
        open={picking}
        used={value.map((p) => p.key)}
        onClose={() => setPicking(false)}
        onPick={(key) => {
          setPicking(false);
          onChange([...value, { key, answer: '' }]);
        }}
      />
    </View>
  );
}
