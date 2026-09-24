<script setup lang="ts">
import { LIFESTYLE_FIELDS, type Lifestyle } from '@repo/core';

/** PRO-85: one single-choice chip row per lifestyle field; "Prefer not to say" is null (PRO-82). */
const value = defineModel<Lifestyle>({ required: true });

function pick(key: keyof Lifestyle, option: string | null) {
  value.value = { ...value.value, [key]: option };
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-xs text-muted-foreground">{{ $t('lifestyle.hint') }}</p>
    <div v-for="field in LIFESTYLE_FIELDS" :key="field.key" class="flex flex-col gap-2">
      <span class="text-sm font-medium">{{ $t(`lifestyle.${field.key}.title`) }}</span>
      <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="$t(`lifestyle.${field.key}.title`)">
        <button
          v-for="option in [null, ...field.options]"
          :key="option ?? 'none'"
          type="button"
          role="radio"
          class="rounded-full border px-3 py-1 text-sm transition-colors"
          :class="value[field.key] === option ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary'"
          :aria-checked="value[field.key] === option"
          @click="pick(field.key, option)"
        >
          {{ option ? $t(`lifestyle.${field.key}.options.${option}`) : $t('lifestyle.preferNotToSay') }}
        </button>
      </div>
    </div>
  </div>
</template>
