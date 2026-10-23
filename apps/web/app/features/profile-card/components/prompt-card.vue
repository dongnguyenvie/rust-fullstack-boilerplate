<script setup lang="ts">
import { promptText } from '@repo/core';
import { useI18n } from '#imports';

/** PRO-143: one answered prompt: the question small, the answer large. */
defineProps<{ promptKey: string; answer: string }>();
const { locale } = useI18n();
</script>

<template>
  <section class="rounded-lg border border-border bg-secondary p-4">
    <h3 class="text-sm font-semibold text-muted-foreground">{{ promptText(promptKey, locale) }}</h3>
    <p class="mt-1 whitespace-pre-line font-display text-xl font-semibold leading-snug">{{ answer }}</p>
  </section>
</template>
