<script setup lang="ts">
import { ROUTES } from '~/core/navigation/routes';
import { useRoute } from '#imports';
import { NuxtLink } from '#components';

/** DIS-134: "For you · Top Picks · Explore" on top of each Discover section. */
const route = useRoute();
const tabs = [
  { labelKey: 'discover.sections.forYou', to: ROUTES.app.discover },
  { labelKey: 'nav.app.topPicks', to: ROUTES.app.topPicks },
  { labelKey: 'nav.app.explore', to: ROUTES.app.explore },
] as const;

function isActive(path: string) {
  return route.path === path || route.path.startsWith(`${path}/`);
}
</script>

<template>
  <nav
    class="mx-auto flex w-full max-w-sm gap-1 rounded-full border border-border bg-secondary p-1"
    :aria-label="$t('discover.sections.label')"
  >
    <NuxtLink
      v-for="tab in tabs"
      :key="tab.to"
      :to="tab.to"
      class="flex-1 rounded-full px-3 py-1.5 text-center text-13 font-bold transition-colors"
      :class="
        isActive(tab.to) ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
      "
      :aria-current="isActive(tab.to) ? 'page' : undefined"
    >
      {{ $t(tab.labelKey) }}
    </NuxtLink>
  </nav>
</template>
