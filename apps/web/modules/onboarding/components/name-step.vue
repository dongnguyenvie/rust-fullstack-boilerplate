<script setup lang="ts">
import type { OnboardingState } from '../composables/use-onboarding';
import { FIRST_NAME_MAX, FIRST_NAME_PATTERN } from '../onboarding-steps';

const props = defineProps<{ state: OnboardingState }>();

const name = ref(props.state.me.value?.firstName ?? '');
const invalid = ref(false);

async function submit() {
  const value = name.value.trim().replace(/\s+/g, ' ');
  invalid.value = [...value].length < 1 || [...value].length > FIRST_NAME_MAX || !FIRST_NAME_PATTERN.test(value);
  if (invalid.value) return;
  await props.state.saveBasics({ firstName: value });
}
</script>

<template>
  <form class="flex flex-col gap-3" novalidate @submit.prevent="submit">
    <Label for="onboarding-name">{{ $t('onboarding.name.label') }}</Label>
    <Input
      id="onboarding-name"
      v-model="name"
      autocomplete="given-name"
      :maxlength="FIRST_NAME_MAX"
      :placeholder="$t('onboarding.name.placeholder')"
      :aria-invalid="invalid"
      class="h-11"
      autofocus
    />
    <p class="text-sm" :class="invalid ? 'text-destructive' : 'text-muted-foreground'" :role="invalid ? 'alert' : undefined">
      {{ invalid ? $t('onboarding.errors.INVALID_FIRST_NAME') : $t('onboarding.name.hint') }}
    </p>
    <Button type="submit" size="lg" class="h-11 rounded-full" :disabled="state.saving.value || !name.trim()">
      {{ $t('onboarding.continue') }}
    </Button>
  </form>
</template>
