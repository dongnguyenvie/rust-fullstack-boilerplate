import AsyncStorage from '@react-native-async-storage/async-storage';
import { Video, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import { ignoreError } from '@/lib/observability';
import { useThemeColors } from '@/lib/use-theme-colors';
import { storageKey } from '@/lib/brand';

const DISMISS_KEY = storageKey('videoCallBanner.dismissed.');

/** CHA-100: my switch, as a line of the chat header menu. */
export function VideoCallsSwitch({
  enabled,
  onChange,
}: {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  return (
    <Pressable
      className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent"
      onPress={() => onChange(!enabled)}
    >
      <Video size={22} color={colors.primary} />
      <View className="flex-1">
        <Text className="text-base font-semibold">{t('calls.settings.title')}</Text>
        <Text className="text-sm text-muted-foreground">{t('calls.settings.hint')}</Text>
      </View>
      <Switch checked={enabled} onCheckedChange={onChange} aria-label={t('calls.settings.title')} />
    </Pressable>
  );
}

/**
 * CHA-101: "{firstName} would like to video chat" while their switch is on and mine is
 * off, with Turn on and a dismiss remembered per conversation on this device.
 */
export function VideoCallBanner({
  conversationId,
  name,
  visible,
  onTurnOn,
}: {
  conversationId: string;
  name: string;
  visible: boolean;
  onTurnOn: () => void;
}) {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    void AsyncStorage.getItem(DISMISS_KEY + conversationId)
      .catch(ignoreError('storage unavailable: the hint shows again'))
      .then((saved) => live && setDismissed(saved === 'true'));
    return () => {
      live = false;
    };
  }, [conversationId]);

  if (!visible || dismissed !== false) return null;

  const dismiss = () => {
    setDismissed(true);
    void AsyncStorage.setItem(DISMISS_KEY + conversationId, 'true').catch(
      ignoreError('storage unavailable: the hint shows again'),
    );
  };

  return (
    <View className="flex-row items-center gap-3 border-b border-border bg-muted/60 px-4 py-2.5">
      <Video size={20} color={colors.primary} />
      <Text className="flex-1 text-sm font-semibold" numberOfLines={2}>
        {t('calls.banner.body', { name })}
      </Text>
      <Button size="sm" onPress={onTurnOn}>
        <Text>{t('calls.banner.turnOn')}</Text>
      </Button>
      <Pressable
        className="size-8 items-center justify-center"
        onPress={dismiss}
        hitSlop={8}
        aria-label={t('calls.banner.dismiss')}
      >
        <X size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}
