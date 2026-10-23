<script setup lang="ts">
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import type { useProfilePause } from '../composables/use-profile-pause';
import { computed } from 'vue';
import SharedFormError from '~/shared/components/form-error.vue';
import { Switch } from '~/shared/ui/switch';

/** PRO-60..63: pause with what it means, so nobody pauses by surprise. */
const props = defineProps<{ state: ReturnType<typeof useProfilePause> }>();

const pauseError = useErrorMessage('profile.pause');
const errorMessage = computed(() => pauseError(props.state.failure.value));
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
    <SharedFormError :message="errorMessage" />
  </div>
</template>
