<script setup lang="ts">
import { Gender } from '~/graphql/graphql';
import type { OnboardingState } from '../composables/use-onboarding';

const props = defineProps<{ state: OnboardingState }>();

/** PRO-5: one of three. */
const OPTIONS = [Gender.WOMAN, Gender.MAN, Gender.NONBINARY] as const;
const gender = ref<Gender | null>(props.state.me.value?.gender ?? null);

async function submit() {
  if (gender.value) await props.state.saveBasics({ gender: gender.value });
}
</script>

<template>
  <form class="flex flex-col gap-3" @submit.prevent="submit">
    <div role="radiogroup" :aria-label="$t('onboarding.gender.title')" class="flex flex-col gap-2">
      <Button
        v-for="option in OPTIONS"
        :key="option"
        type="button"
        role="radio"
        :aria-checked="gender === option"
        :variant="gender === option ? 'default' : 'outline'"
        size="lg"
        class="h-12 justify-start rounded-full px-6"
        @click="gender = option"
      >
        {{ $t(`onboarding.genders.${option}`) }}
      </Button>
    </div>
    <Button type="submit" size="lg" class="mt-2 h-11 rounded-full" :disabled="state.saving.value || !gender">
      {{ $t('onboarding.continue') }}
    </Button>
  </form>
</template>
