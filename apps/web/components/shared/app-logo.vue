<script setup lang="ts">
import { ROUTES } from '~/config/routes';

withDefaults(defineProps<{ to?: string; compact?: boolean }>(), {
  to: ROUTES.public.home,
  compact: false,
});
</script>

<template>
  <NuxtLink :to="to" class="flex items-center gap-2">
    <span class="flex size-8 items-center justify-center rounded-[0.625rem] bg-brand p-1.5 text-white shadow-[0_6px_16px_-6px_rgb(244_63_115/60%)]">
      <SharedBrandMark class="size-full" />
    </span>
    <span :class="compact ? 'sr-only' : 'text-lg font-extrabold tracking-tight text-foreground'">
      {{ $t('brand.name') }}
    </span>
  </NuxtLink>
</template>
