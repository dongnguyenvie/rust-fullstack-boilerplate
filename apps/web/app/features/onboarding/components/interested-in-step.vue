<script setup lang="ts">
import { Gender } from '@repo/core';
import type { OnboardingState } from '../composables/use-onboarding';
import { computed, ref } from 'vue';
import { Button } from '~/shared/ui/button';

const props = defineProps<{ state: OnboardingState }>();

/** PRO-6: a non-empty set; "Everyone" is all three. */
const OPTIONS = [Gender.WOMAN, Gender.MAN, Gender.NONBINARY] as const;
const selected = ref<Gender[]>([...(props.state.me.value?.interestedIn ?? [])]);
const everyone = computed(() => OPTIONS.every((option) => selected.value.includes(option)));

function toggle(option: Gender) {
  selected.value = selected.value.includes(option)
    ? selected.value.filter((value) => value !== option)
    : [...selected.value, option];
}

function toggleEveryone() {
  selected.value = everyone.value ? [] : [...OPTIONS];
}

async function submit() {
  if (selected.value.length) await props.state.saveBasics({ interestedIn: selected.value });
}
</script>

<template>
  <form class="flex flex-col gap-3" @submit.prevent="submit">
    <div role="group" :aria-label="$t('onboarding.interestedIn.title')" class="flex flex-col gap-2">
      <Button
        v-for="option in OPTIONS"
        :key="option"
        type="button"
        :aria-pressed="selected.includes(option)"
        variant="outline"
        size="lg"
        class="justify-start px-6"
        :class="{
          'border-primary bg-accent text-accent-foreground hover:border-primary': selected.includes(option),
        }"
        @click="toggle(option)"
      >
        {{ $t(`onboarding.interestedIn.options.${option}`) }}
      </Button>
      <Button
        type="button"
        :aria-pressed="everyone"
        variant="outline"
        size="lg"
        class="justify-start px-6"
        :class="{ 'border-primary bg-accent text-accent-foreground hover:border-primary': everyone }"
        @click="toggleEveryone"
      >
        {{ $t('onboarding.interestedIn.everyone') }}
      </Button>
    </div>
    <p class="text-sm text-muted-foreground">{{ $t('onboarding.interestedIn.hint') }}</p>
    <Button type="submit" variant="primary" size="lg" :disabled="state.saving.value || !selected.length">
      {{ $t('onboarding.continue') }}
    </Button>
  </form>
</template>
