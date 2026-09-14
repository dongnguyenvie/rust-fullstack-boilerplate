<script setup lang="ts">
import { ROUTES } from '~/config/routes';

withDefaults(defineProps<{ to?: string; compact?: boolean }>(), {
  to: ROUTES.public.home,
  compact: false,
});
</script>

<template>
  <NuxtLink :to="to" class="flex items-center gap-2">
    <span class="flex size-9 items-center justify-center rounded-xl bg-primary p-1.5 text-primary-foreground">
      <SharedBrandMark class="size-full" />
    </span>
    <span :class="compact ? 'sr-only' : 'text-lg font-extrabold tracking-tight text-primary'">
      {{ $t('brand.name') }}
    </span>
  </NuxtLink>
</template>
