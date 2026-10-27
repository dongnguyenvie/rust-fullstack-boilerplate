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

/** PRO-6: a non-empty set; "Everyone" selects all three. */
export function InterestedInStepScreen() {
  const { t } = useTranslation();
  const { profile } = useOnboardingState();
  const { goNext, goBack } = useOnboardingNav(OnboardingStep.INTERESTED_IN);
  const [selected, setSelected] = useState<Gender[]>(profile.interestedIn);
  const [error, setError] = useState<string | null>(null);
  const { saveInterestedIn, pending } = useOnboardingSave();
  const everyone = GENDERS.every((g) => selected.includes(g));

  const toggle = (g: Gender) =>
    setSelected((list) => (list.includes(g) ? list.filter((x) => x !== g) : [...list, g]));

  async function submit() {
    if (selected.length === 0) return;
    setError(null);
    const result = await saveInterestedIn(GENDERS.filter((g) => selected.includes(g)));
    if (!result.ok) return setError(errorMessage(t, 'onboarding', result.error));
    goNext();
  }

  return (
    <OnboardingLayout
      step={OnboardingStep.INTERESTED_IN}
      title={t('onboarding.interestedIn.title')}
      subtitle={t('onboarding.interestedIn.subtitle')}
      onBack={goBack}
      error={error}
      action={{
        label: t('common.continue'),
        onPress: submit,
        disabled: selected.length === 0,
        loading: pending,
      }}
    >
      <View className="gap-3">
        {GENDERS.map((g) => (
          <ChoiceRow
            key={g}
            multi
            label={t(`onboarding.interestedIn.${g}`)}
            selected={selected.includes(g)}
            onPress={() => toggle(g)}
          />
        ))}
        <ChoiceRow
          multi
          label={t('onboarding.interestedIn.everyone')}
          selected={everyone}
          onPress={() => setSelected(everyone ? [] : [...GENDERS])}
        />
      </View>
    </OnboardingLayout>
  );
}
