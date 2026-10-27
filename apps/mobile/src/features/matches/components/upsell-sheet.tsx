import { useRouter } from 'expo-router';
import { Heart } from 'lucide-react-native';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/shared/components/bottom-sheet';
import { Button } from '@/shared/ui/button';
import { Text } from '@/shared/ui/text';

import { useUpsellViewed } from '@/features/subscriptions';
import { routes } from '@/core/navigation/routes';
import { COLORS } from '@/shared/theme/colors';

/** MAT-27: tapping a blurred tile pitches Gold. The upgrade button opens the paywall on Gold. */
export function UpsellSheet({ open, count, onClose }: { open: boolean; count: string; onClose: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  useUpsellViewed(open, 'likes_you');
  return (
    <BottomSheet open={open} onClose={onClose} className="items-center gap-3">
      <View className="size-16 items-center justify-center rounded-full bg-muted">
        <Heart size={32} color={COLORS.gold} fill={COLORS.gold} />
      </View>
      <Text className="text-center text-2xl font-extrabold">{t('matches.likes.upsellTitle', { count })}</Text>
      <Text className="text-center text-muted-foreground">{t('matches.likes.upsellBody')}</Text>
      <View className="w-full gap-2 pt-2">
        <Button
          onPress={() => {
            onClose();
            router.push(routes.paywall('likes_you', 'GOLD'));
          }}
        >
          <Text>{t('matches.likes.upgrade')}</Text>
        </Button>
        <Button variant="ghost" onPress={onClose}>
          <Text>{t('common.notNow')}</Text>
        </Button>
      </View>
    </BottomSheet>
  );
}
