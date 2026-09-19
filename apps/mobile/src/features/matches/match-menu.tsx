import { HeartCrack } from 'lucide-react-native';
import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';

/** The match profile's menu. Block and report join it with safety (M4). */
export function MatchMenu({ open, onClose, onUnmatch }: { open: boolean; onClose: () => void; onUnmatch: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable className="absolute inset-0 bg-black/40" onPress={onClose} aria-label={t('matches.profile.closeMenu')} />
        <SafeAreaView edges={['bottom']} className="rounded-t-card bg-background px-4 pb-4 pt-3">
          <View className="mb-3 h-1 w-10 self-center rounded-full bg-muted" />
          <Pressable className="flex-row items-center gap-3 rounded-md px-3 py-4 active:bg-accent" onPress={onUnmatch}>
            <HeartCrack size={22} color="#F06795" />
            <Text className="text-base font-semibold text-pass">{t('matches.profile.unmatch')}</Text>
          </Pressable>
          <Pressable className="items-center rounded-md px-3 py-4 active:bg-accent" onPress={onClose}>
            <Text className="text-base text-muted-foreground">{t('matches.profile.cancel')}</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
