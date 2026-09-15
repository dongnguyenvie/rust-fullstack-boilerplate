<script setup lang="ts">
import { Apple, Play } from 'lucide-vue-next';

/**
 * App Store / Google Play badges. Until a listing exists (no URL configured)
 * a badge renders as an inert "coming soon" tile rather than a dead link.
 */
const config = useRuntimeConfig();

const stores = computed(() => [
  { key: 'appStore', icon: Apple, url: String(config.public.appStoreUrl ?? '') },
  { key: 'playStore', icon: Play, url: String(config.public.playStoreUrl ?? '') },
]);
</script>

<template>
  <ul class="flex flex-wrap justify-center gap-3">
    <li v-for="store in stores" :key="store.key">
      <component
        :is="store.url ? 'a' : 'div'"
        :href="store.url || undefined"
        :rel="store.url ? 'noopener' : undefined"
        class="flex h-14 min-w-44 items-center gap-3 rounded-xl bg-foreground px-4 text-background"
        :class="store.url ? 'transition-opacity hover:opacity-90' : 'opacity-60'"
        :aria-disabled="store.url ? undefined : 'true'"
      >
        <component :is="store.icon" class="size-7 shrink-0" aria-hidden="true" />
        <span class="flex flex-col text-left leading-tight">
          <span class="text-[0.7rem]">{{ store.url ? $t(`landing.stores.${store.key}.kicker`) : $t('landing.stores.comingSoon') }}</span>
          <span class="text-base font-bold">{{ $t(`landing.stores.${store.key}.name`) }}</span>
        </span>
      </component>
    </li>
  </ul>
</template>
