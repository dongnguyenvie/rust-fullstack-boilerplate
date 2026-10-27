import { OnboardingStep, PHOTO_LIMITS } from '@repo/core';
import { useTranslation } from 'react-i18next';
import { Text } from '@/shared/ui/text';
import { OnboardingLayout } from '../components/onboarding-layout';
import { useOnboardingNav } from '../hooks/use-onboarding-nav';
import { PhotoGrid, usePhotoGrid } from '@/features/photos';

/** PRO-7: at least 2 non-rejected photos; each is saved on upload, so there is nothing to submit. */
export function PhotosStepScreen() {
  const { t } = useTranslation();
  const { goNext, goBack } = useOnboardingNav(OnboardingStep.PHOTOS);
  const grid = usePhotoGrid();
  const missing = Math.max(0, PHOTO_LIMITS.min - grid.usableCount);

  return (
    <OnboardingLayout
      step={OnboardingStep.PHOTOS}
      title={t('onboarding.photos.title')}
      subtitle={t('onboarding.photos.subtitle')}
      onBack={goBack}
      action={{
        label: missing > 0 ? t('onboarding.photos.needMore', { count: missing }) : t('common.continue'),
        onPress: goNext,
        disabled: missing > 0 || grid.uploading,
      }}
    >
      <PhotoGrid grid={grid} />
      <Text className="text-sm text-muted-foreground">{t('onboarding.photos.hint')}</Text>
    </OnboardingLayout>
  );
}
