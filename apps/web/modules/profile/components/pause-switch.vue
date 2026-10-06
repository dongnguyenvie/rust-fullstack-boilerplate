<script setup lang="ts">
import type { useProfilePause } from '../composables/use-profile-pause';

/** PRO-60..63: pause with what it means, so nobody pauses by surprise. */
const props = defineProps<{ state: ReturnType<typeof useProfilePause> }>();

const { t, te } = useI18n();
const errorMessage = computed(() => {
  const code = props.state.errorCode.value;
  if (!code) return null;
  const key = `profile.pause.errors.${code}`;
  return t(te(key) ? key : 'profile.pause.errors.generic');
});
</script>

<template>
  <div class="flex flex-col gap-2">
    <label class="flex items-center justify-between gap-4">
      <span class="font-medium">{{ $t('profile.pause.label') }}</span>
      <Switch
        :model-value="!!state.paused.value"
        :disabled="state.paused.value === null || state.saving.value"
        @update:model-value="(value: boolean) => state.setPaused(value)"
      />
    </label>
    <p class="text-sm text-muted-foreground">
      {{ state.paused.value ? $t('profile.pause.pausedExplanation') : $t('profile.pause.explanation') }}
    </p>
    <p v-if="errorMessage" class="text-sm text-destructive" role="alert">{{ errorMessage }}</p>
  </div>
</template>
