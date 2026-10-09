import { OnboardingStep } from '@repo/core';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  ChoiceRow,
  GENDERS,
  OnboardingLayout,
  useOnboardingNav,
  useOnboardingState,
  useSaveGender,
  type Gender,
} from '@/features/onboarding';
import { errorMessage } from '@/lib/graphql';

/** PRO-5: one of woman, man, nonbinary. */
export default function GenderStep() {
  const { t } = useTranslation();
  const { profile } = useOnboardingState();
  const { goNext, goBack } = useOnboardingNav(OnboardingStep.GENDER);
  const [gender, setGender] = useState<Gender | null>(profile.gender);
  const [error, setError] = useState<string | null>(null);
  const { run, fetching } = useSaveGender();

  async function submit() {
    if (!gender) return;
    setError(null);
    const result = await run(gender);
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
      action={{ label: t('common.continue'), onPress: submit, disabled: !gender, loading: fetching }}
    >
      <View className="gap-3">
        {GENDERS.map((g) => (
          <ChoiceRow key={g} label={t(`onboarding.genders.${g}`)} selected={gender === g} onPress={() => setGender(g)} />
        ))}
      </View>
    </OnboardingLayout>
  );
}
