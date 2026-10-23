/**
 * Public API of the `onboarding` feature (R4, ENG-458): code outside `features/onboarding/` imports
 * only from here. Add an export when another feature, a view or a layout needs it; never
 * re-export a file with import side effects, a heavy library or server-only code.
 */
export { default as OnboardingBirthdayStep } from './components/birthday-step.vue';
export { default as OnboardingGenderStep } from './components/gender-step.vue';
export { default as OnboardingInterestedInStep } from './components/interested-in-step.vue';
export { default as OnboardingLocationStep } from './components/location-step.vue';
export { default as OnboardingNameStep } from './components/name-step.vue';
export { default as OnboardingPhotosStep } from './components/photos-step.vue';
export { useOnboarding } from './composables/use-onboarding';
export type { OnboardingState } from './composables/use-onboarding';
export { ONBOARDING_STEPS, deviceTimeZone } from './onboarding-steps';
