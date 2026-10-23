<script setup lang="ts">
import { useItsAMatch } from '~/features/matches/composables/use-its-a-match';
import { isExploreTheme } from '@repo/core';
import { ArrowLeft } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import type { DeckMatch } from '~/features/discover/composables/use-deck';
import { EXPLORE_THEME_ICONS } from '~/features/discover/explore-themes';
import { computed } from 'vue';
import { navigateTo, useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import DiscoverDeck from '~/features/discover/components/deck.vue';
import { Button } from '~/shared/ui/button';

const props = defineProps<{ theme: string }>();
const theme = computed(() => {
  const key = props.theme;
  return isExploreTheme(key) ? key : null;
});
// DIS-131: an unknown theme has no deck.
if (!theme.value) await navigateTo(ROUTES.app.explore, { replace: true });

const { t } = useI18n();
useHead({
  title: () =>
    theme.value ? t(`discover.explore.themes.${theme.value}.title`) : t('discover.explore.title'),
});

/** MAT-11: a match from an Explore deck shows "It's a match" like Discover. */
const itsAMatch = useItsAMatch();
function onMatch({ matchId, conversationId, isSuperLike, card }: DeckMatch) {
  itsAMatch.show({ matchId, conversationId, isSuperLike, other: card });
}
</script>

<template>
  <section v-if="theme" class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <div class="mx-auto flex w-full max-w-sm items-center gap-3">
      <Button as-child variant="ghost" size="icon" class="rounded-full">
        <NuxtLink :to="ROUTES.app.explore" :aria-label="$t('discover.explore.back')">
          <ArrowLeft class="size-5" />
        </NuxtLink>
      </Button>
      <component :is="EXPLORE_THEME_ICONS[theme]" class="size-5 text-primary" />
      <h1 class="text-lg font-bold">{{ $t(`discover.explore.themes.${theme}.title`) }}</h1>
    </div>
    <DiscoverDeck :key="theme" :theme="theme" @match="onMatch" />
  </section>
</template>
