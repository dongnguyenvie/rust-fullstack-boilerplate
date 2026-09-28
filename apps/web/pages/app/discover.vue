<script setup lang="ts">
import { AnalyticsEvent, track } from '~/modules/analytics/analytics';
import type { DeckMatch } from '~/modules/discover/composables/use-deck';

definePageMeta({ layout: 'app' });

const { t } = useI18n();
useHead({ title: () => `${t('pages.app.discover.title')} · ${t('brand.name')}` });

onMounted(() => track(AnalyticsEvent.DECK_VIEWED));

/** MAT-11: the second swiper sees "It's a match" right after the swipe. */
const itsAMatch = useItsAMatch();
function onMatch({ matchId, conversationId, isSuperLike, card }: DeckMatch) {
  itsAMatch.show({ matchId, conversationId, isSuperLike, other: card });
}
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <h1 class="sr-only">{{ $t('pages.app.discover.title') }}</h1>
    <DiscoverBoostStatus class="mx-auto" />
    <DiscoverDeck @match="onMatch" />
  </section>
</template>
