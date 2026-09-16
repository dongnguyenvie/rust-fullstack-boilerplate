import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { nextStepOf, previousStepOf, stepRoute, type OnboardingStep } from './steps';

/**
 * Moves between steps. Back pops the stack when there is one; after a resume (PRO-2) the stack
 * starts at the resumed step, so back replaces with the previous step instead.
 */
export function useOnboardingNav(step: OnboardingStep) {
  const router = useRouter();
  const previous = previousStepOf(step);

  const goNext = useCallback(() => {
    const next = nextStepOf(step);
    if (next) router.push(stepRoute(next));
  }, [router, step]);

  const goBack = useCallback(() => {
    if (!previous) return;
    if (router.canGoBack()) router.back();
    else router.replace(stepRoute(previous));
  }, [router, previous]);

  return { goNext, goBack: previous ? goBack : undefined };
}
