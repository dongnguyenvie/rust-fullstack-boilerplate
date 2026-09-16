/** PRO-1: onboarding steps in order; each is a route in `app/(onboarding)/`. */
export const ONBOARDING_STEPS = ['name', 'birthday', 'gender', 'interested-in', 'photos', 'location'] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

export const stepIndex = (step: OnboardingStep) => ONBOARDING_STEPS.indexOf(step);

export const stepRoute = (step: OnboardingStep) => `/(onboarding)/${step}` as const;

export const nextStepOf = (step: OnboardingStep): OnboardingStep | null => ONBOARDING_STEPS[stepIndex(step) + 1] ?? null;

export const previousStepOf = (step: OnboardingStep): OnboardingStep | null => ONBOARDING_STEPS[stepIndex(step) - 1] ?? null;
