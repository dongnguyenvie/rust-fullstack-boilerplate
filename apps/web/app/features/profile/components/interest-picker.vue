<script setup lang="ts">
import { INTERESTS, PROFILE_LIMITS } from '@repo/core';
import { chipVariants } from '~/shared/ui/chip';
import { computed } from 'vue';

/** PRO-31 / PRO-37: up to 5 keys from the fixed catalog, labels from `profile.interests.<key>`. */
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
          :class="[
            chipVariants({ selected: selected.includes(key) }),
            'h-8.5 px-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-40',
          ]"
          :aria-pressed="selected.includes(key)"
          :disabled="full && !selected.includes(key)"
          @click="toggle(key)"
        >
          {{ $t(`profile.interests.${key}`) }}
        </button>
      </li>
    </ul>
  </div>
</template>
