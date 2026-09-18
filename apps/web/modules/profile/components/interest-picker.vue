<script setup lang="ts">
import { INTERESTS, PROFILE_LIMITS } from '@repo/core';

/** PRO-31 / PRO-37: up to 5 keys from the fixed catalog, labels from `interests.<key>`. */
const selected = defineModel<string[]>({ required: true });

const full = computed(() => selected.value.length >= PROFILE_LIMITS.interestsMax);

function toggle(key: string) {
  if (selected.value.includes(key)) selected.value = selected.value.filter((k) => k !== key);
  else if (!full.value) selected.value = [...selected.value, key];
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <p class="text-xs text-muted-foreground" aria-live="polite">
      {{ $t('profile.fields.interestsCount', { count: selected.length, max: PROFILE_LIMITS.interestsMax }) }}
    </p>
    <ul class="flex flex-wrap gap-2">
      <li v-for="key in INTERESTS" :key="key">
        <button
          type="button"
          class="rounded-full border px-3 py-1 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          :class="selected.includes(key)
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border hover:border-primary'"
          :aria-pressed="selected.includes(key)"
          :disabled="full && !selected.includes(key)"
          @click="toggle(key)"
        >
          {{ $t(`interests.${key}`) }}
        </button>
      </li>
    </ul>
  </div>
</template>
