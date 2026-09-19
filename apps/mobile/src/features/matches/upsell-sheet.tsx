import { Heart } from 'lucide-react-native';
import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

const GOLD = '#F5B748';

/** MAT-27: tapping a blurred tile pitches Gold. The paywall comes with subscriptions (M5). */
export function UpsellSheet({ open, count, onClose }: { open: boolean; count: string; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable className="absolute inset-0 bg-black/40" onPress={onClose} aria-label={t('matches.likes.notNow')} />
        <SafeAreaView edges={['bottom']} className="items-center gap-3 rounded-t-card bg-background px-6 pb-4 pt-3">
          <View className="mb-1 h-1 w-10 self-center rounded-full bg-muted" />
          <View className="size-16 items-center justify-center rounded-full bg-muted">
            <Heart size={32} color={GOLD} fill={GOLD} />
          </View>
          <Text className="text-center text-2xl font-extrabold">{t('matches.likes.upsellTitle', { count })}</Text>
          <Text className="text-center text-muted-foreground">{t('matches.likes.upsellBody')}</Text>
          <View className="w-full gap-2 pt-2">
            <Button onPress={onClose}>
              <Text>{t('matches.likes.upgrade')}</Text>
            </Button>
            <Text className="text-center text-xs text-muted-foreground">{t('matches.likes.upgradeSoon')}</Text>
            <Button variant="ghost" onPress={onClose}>
              <Text>{t('matches.likes.notNow')}</Text>
            </Button>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
