<script setup lang="ts">
import { OnboardingStep } from '@repo/core';
import {
  type OnboardingState,
  OnboardingBirthdayStep,
  OnboardingGenderStep,
  OnboardingInterestedInStep,
  OnboardingLocationStep,
  OnboardingNameStep,
  OnboardingPhotosStep,
} from '~/features/onboarding';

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
