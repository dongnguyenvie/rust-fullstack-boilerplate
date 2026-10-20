import { OnboardingStep } from '@repo/core';

/** A step the member fills in; `DONE` (every step saved) has no screen of its own. */
export type ProfileStep = Exclude<OnboardingStep, OnboardingStep.DONE>;

/** PRO-1: onboarding steps in order; each is a route in `app/(onboarding)/`. The core enum is the step id. */
export const ONBOARDING_STEPS = [
  OnboardingStep.NAME,
  OnboardingStep.BIRTHDAY,
  OnboardingStep.GENDER,
  OnboardingStep.INTERESTED_IN,
  OnboardingStep.PHOTOS,
  OnboardingStep.LOCATION,
] as const satisfies readonly ProfileStep[];

/** The route segment of each step: the one place a step id becomes a file name. */
const STEP_SEGMENTS = {
  [OnboardingStep.NAME]: 'name',
  [OnboardingStep.BIRTHDAY]: 'birthday',
  [OnboardingStep.GENDER]: 'gender',
  [OnboardingStep.INTERESTED_IN]: 'interested-in',
  [OnboardingStep.PHOTOS]: 'photos',
  [OnboardingStep.LOCATION]: 'location',
} as const satisfies Record<ProfileStep, string>;

export const stepIndex = (step: ProfileStep) => ONBOARDING_STEPS.indexOf(step);

export const stepRoute = (step: ProfileStep) => `/${STEP_SEGMENTS[step]}` as const;

export const nextStepOf = (step: ProfileStep): ProfileStep | null =>
  ONBOARDING_STEPS[stepIndex(step) + 1] ?? null;

export const previousStepOf = (step: ProfileStep): ProfileStep | null =>
  ONBOARDING_STEPS[stepIndex(step) - 1] ?? null;

/** The step the API reports as next, as a screen. `DONE` means every step is saved but `completeOnboarding` was not called: the last screen. */
export function resumeStep(next: `${OnboardingStep}`): ProfileStep {
  return ONBOARDING_STEPS.find((step) => step === next) ?? OnboardingStep.LOCATION;
}
