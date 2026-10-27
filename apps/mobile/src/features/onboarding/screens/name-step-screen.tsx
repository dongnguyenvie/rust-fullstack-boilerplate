import { FIRST_NAME_MAX, FIRST_NAME_PATTERN, OnboardingStep } from '@repo/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Text } from '@/shared/ui/text';
import { OnboardingLayout } from '../components/onboarding-layout';
import { useOnboardingNav } from '../hooks/use-onboarding-nav';
import { useOnboardingState } from '../hooks/use-onboarding-state';
import { useOnboardingSave } from '../hooks/use-onboarding-save';
import { useSession } from '@/core/session';
import { errorMessage } from '@/core/graphql';

export function NameStepScreen() {
  const { t } = useTranslation();
  const { member, signOut } = useSession();
  const { profile } = useOnboardingState();
  const { goNext } = useOnboardingNav(OnboardingStep.NAME);
  const [name, setName] = useState(profile.firstName ?? member?.name?.split(' ')[0] ?? '');
  const [error, setError] = useState<string | null>(null);
  const { saveFirstName, pending } = useOnboardingSave();
  const trimmed = name.normalize('NFC').trim().replace(/\s+/g, ' ');

  async function submit() {
    // PRO-3: 1 to FIRST_NAME_MAX characters (any script, diacritics included), spaces, `-` and `'`.
    if ([...trimmed].length > FIRST_NAME_MAX || !FIRST_NAME_PATTERN.test(trimmed)) {
      setError(t('onboarding.errors.INVALID_FIRST_NAME'));
      return;
    }
    setError(null);
    const result = await saveFirstName(trimmed);
    if (!result.ok) return setError(errorMessage(t, 'onboarding', result.error));
    goNext();
  }

  return (
    <OnboardingLayout
      step={OnboardingStep.NAME}
      title={t('onboarding.name.title')}
      subtitle={t('onboarding.name.subtitle')}
      error={error}
      action={{
        label: t('common.continue'),
        onPress: submit,
        disabled: trimmed.length === 0,
        loading: pending,
      }}
      footer={
        <Button variant="ghost" onPress={signOut}>
          <Text>{t('common.signOut')}</Text>
        </Button>
      }
    >
      <Input
        value={name}
        onChangeText={setName}
        placeholder={t('onboarding.name.placeholder')}
        textContentType="givenName"
        autoComplete="given-name"
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={FIRST_NAME_MAX}
        autoFocus
        returnKeyType="next"
        onSubmitEditing={submit}
      />
      <Text className="text-sm text-muted-foreground">{t('onboarding.name.hint')}</Text>
    </OnboardingLayout>
  );
}
