import { OnboardingStep } from '@repo/core';
import { resumeStep } from '../steps';
import { useMe } from './use-me';

/** `me` with saved onboarding values and `onboarding.nextStep` (PRO-2). */
export function useOnboardingState() {
  const { me, loading, error, reload } = useMe();
  return {
    loading,
    error,
    reload,
    me,
    completed: me?.onboarding.completed ?? false,
    nextStep: resumeStep(me?.onboarding.nextStep ?? OnboardingStep.NAME),
    profile: {
      firstName: me?.firstName ?? null,
      gender: me?.gender ?? null,
      interestedIn: me?.interestedIn ?? [],
      /** Only a confirmed birthday is locked (P1.3). */
      birthday: me?.birthdayConfirmedAt ? (me.birthday ?? null) : null,
    },
  };
}
