import type { Ref } from 'vue';
import type { OnboardingFailure } from './use-onboarding';

/** The translated text for an onboarding failure, or `null` when there is none. */
export function useOnboardingFailureMessage(failure: Ref<OnboardingFailure | null>) {
  const { t, te } = useI18n();
  return computed(() => {
    if (!failure.value) return null;
    const key = `onboarding.errors.${failure.value.code}`;
    return te(key) ? t(key) : t('onboarding.errors.generic');
  });
}
