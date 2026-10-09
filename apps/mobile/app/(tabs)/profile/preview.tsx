import { useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { usePhotoGrid } from '@/features/photos';
import { useCardPreview } from '@/features/profile';
import { ProfileCard, ProfileSheet } from '@/features/profile-card';
import { useThemeColors } from '@/lib/theme';


/** PRO-40: my card exactly as the deck renders it (`myCardPreview`), with the full profile sheet behind it. */
export default function ProfilePreviewScreen() {
  const colors = useThemeColors();
  const { t } = useTranslation();
  const { card, loading, error, retry } = useCardPreview();
  const grid = usePhotoGrid();
  const [open, setOpen] = useState(false);

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (error || !card) {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-background p-6">
        <Text className="text-center text-muted-foreground">{t('profile.loadError')}</Text>
        <Button variant="outline" onPress={retry}>
          <Text>{t('common.retry')}</Text>
        </Button>
      </View>
    );
  }

  const hidden = Math.max(0, grid.photos.length - card.photos.length);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerClassName="gap-4 p-5">
      <ProfileCard profile={card} onOpen={() => setOpen(true)} />
      <Text className="text-center text-sm text-muted-foreground">{t('profile.preview.hint')}</Text>
      {hidden > 0 ? <Text className="text-center text-sm text-muted-foreground">{t('profile.preview.hiddenPhotos', { count: hidden })}</Text> : null}
      <Button variant="outline" onPress={() => setOpen(true)}>
        <Text>{t('profile.preview.openFull')}</Text>
      </Button>
      <ProfileSheet profile={card} open={open} onClose={() => setOpen(false)} />
    </ScrollView>
  );
}
