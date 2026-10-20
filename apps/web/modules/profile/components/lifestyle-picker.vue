<script setup lang="ts">
import { LIFESTYLE_FIELDS, type Lifestyle } from '@repo/core';
import { chipVariants } from '~/components/ui/chip';

/** PRO-85: one single-choice chip row per lifestyle field; "Prefer not to say" is null (PRO-82). */
const value = defineModel<Lifestyle>({ required: true });

function pick(key: keyof Lifestyle, option: string | null) {
  value.value = { ...value.value, [key]: option };
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="text-xs text-muted-foreground">{{ $t('profile.lifestyle.hint') }}</p>
    <div v-for="field in LIFESTYLE_FIELDS" :key="field.key" class="flex flex-col gap-2">
      <span class="text-sm font-bold">{{ $t(`profile.lifestyle.${field.key}.title`) }}</span>
      <div
        class="flex flex-wrap gap-2"
        role="radiogroup"
        :aria-label="$t(`profile.lifestyle.${field.key}.title`)"
      >
        <button
          v-for="option in [null, ...field.options]"
          :key="option ?? 'none'"
          type="button"
          role="radio"
          :class="[
            chipVariants({ selected: value[field.key] === option }),
            'h-8.5 px-3.5 text-sm hover:border-plum-300',
          ]"
          :aria-checked="value[field.key] === option"
          @click="pick(field.key, option)"
        >
          {{
            option
              ? $t(`profile.lifestyle.${field.key}.options.${option}`)
              : $t('profile.lifestyle.preferNotToSay')
          }}
        </button>
      </div>
    </div>
  </div>
</template>
