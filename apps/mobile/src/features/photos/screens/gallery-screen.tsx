import { ScrollView } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/shared/ui/text';

/** Gallery (TODO: spec reference). */
export function GalleryScreen() {
  const { t } = useTranslation();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="bg-background"
      contentContainerClassName="gap-4 p-5 pb-12"
    >
      <Text>{t('photos.gallery.title')}</Text>
    </ScrollView>
  );
}
