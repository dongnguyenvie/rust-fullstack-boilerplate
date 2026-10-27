import { OnboardingStep, type Gender } from '@repo/core';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChoiceRow } from '../components/choice-row';
import { GENDERS } from '../genders';
import { OnboardingLayout } from '../components/onboarding-layout';
import { useOnboardingNav } from '../hooks/use-onboarding-nav';
import { useOnboardingState } from '../hooks/use-onboarding-state';
import { useOnboardingSave } from '../hooks/use-onboarding-save';
import { errorMessage } from '@/core/graphql';

/** PRO-5: one of woman, man, nonbinary. */
export function GenderStepScreen() {
  const { t } = useTranslation();
  const { profile } = useOnboardingState();
  const { goNext, goBack } = useOnboardingNav(OnboardingStep.GENDER);
  const [gender, setGender] = useState<Gender | null>(profile.gender);
  const [error, setError] = useState<string | null>(null);
  const { saveGender, pending } = useOnboardingSave();

  async function submit() {
    if (!gender) return;
    setError(null);
    const result = await saveGender(gender);
    if (!result.ok) return setError(errorMessage(t, 'onboarding', result.error));
    goNext();
  }

  return (
    <OnboardingLayout
      step={OnboardingStep.GENDER}
      title={t('onboarding.gender.title')}
      subtitle={t('onboarding.gender.subtitle')}
      onBack={goBack}
      error={error}
      action={{ label: t('common.continue'), onPress: submit, disabled: !gender, loading: pending }}
    >
      <View className="gap-3">
        {GENDERS.map((g) => (
          <ChoiceRow
            key={g}
            label={t(`onboarding.genders.${g}`)}
            selected={gender === g}
            onPress={() => setGender(g)}
          />
        ))}
      </View>
    </OnboardingLayout>
  );
}
