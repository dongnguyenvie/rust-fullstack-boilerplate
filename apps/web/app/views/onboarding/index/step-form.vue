<script setup lang="ts">
import { OnboardingStep } from '~/graphql';
import type { OnboardingState } from '~/features/onboarding/composables/use-onboarding';
import OnboardingBirthdayStep from '~/features/onboarding/components/birthday-step.vue';
import OnboardingGenderStep from '~/features/onboarding/components/gender-step.vue';
import OnboardingInterestedInStep from '~/features/onboarding/components/interested-in-step.vue';
import OnboardingLocationStep from '~/features/onboarding/components/location-step.vue';
import OnboardingNameStep from '~/features/onboarding/components/name-step.vue';
import OnboardingPhotosStep from '~/features/onboarding/components/photos-step.vue';

defineProps<{ state: OnboardingState; stepKey: string }>();
</script>

<template>
  <!-- Keyed by step so each form starts from the saved values. -->
  <OnboardingNameStep v-if="state.step.value === OnboardingStep.NAME" :key="stepKey" :state="state" />
  <OnboardingBirthdayStep
    v-else-if="state.step.value === OnboardingStep.BIRTHDAY"
    :key="stepKey"
    :state="state"
  />
  <OnboardingGenderStep
    v-else-if="state.step.value === OnboardingStep.GENDER"
    :key="stepKey"
    :state="state"
  />
  <OnboardingInterestedInStep
    v-else-if="state.step.value === OnboardingStep.INTERESTED_IN"
    :key="stepKey"
    :state="state"
  />
  <OnboardingPhotosStep
    v-else-if="state.step.value === OnboardingStep.PHOTOS"
    :key="stepKey"
    :state="state"
  />
  <OnboardingLocationStep v-else :key="stepKey" :state="state" />
</template>
