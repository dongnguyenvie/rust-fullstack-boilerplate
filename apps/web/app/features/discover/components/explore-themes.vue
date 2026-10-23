<script setup lang="ts">
import { EXPLORE_THEME_KEYS } from '@repo/core';
import { ROUTES } from '~/core/navigation/routes';
import { EXPLORE_THEME_ICONS } from '../explore-themes';
import { NuxtLink } from '#components';

/** DIS-130, DIS-134: the Explore catalog as tiles; each opens that theme's deck. */
</script>

<template>
  <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3">
    <li v-for="key in EXPLORE_THEME_KEYS" :key="key">
      <NuxtLink
        :to="ROUTES.app.exploreTheme(key)"
        class="flex h-full flex-col gap-2 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted"
      >
        <span class="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <component :is="EXPLORE_THEME_ICONS[key]" class="size-5" />
        </span>
        <span class="font-semibold">{{ $t(`discover.explore.themes.${key}.title`) }}</span>
        <span class="text-sm text-muted-foreground">{{ $t(`discover.explore.themes.${key}.subtitle`) }}</span>
      </NuxtLink>
    </li>
  </ul>
</template>
