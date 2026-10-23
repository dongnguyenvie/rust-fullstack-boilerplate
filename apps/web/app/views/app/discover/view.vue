<script setup lang="ts">
import { useItsAMatch } from '~/features/matches/composables/use-its-a-match';
import { AnalyticsEvent, track } from '~/core/analytics/analytics';
import type { DeckMatch } from '~/features/discover/composables/use-deck';
import { onMounted, ref } from 'vue';
import { useHead, useI18n } from '#imports';
import DiscoverBoostStatus from '~/features/discover/components/boost-status.vue';
import DiscoverDeck from '~/features/discover/components/deck.vue';
import DiscoverPassportPicker from '~/features/discover/components/passport-picker.vue';
import DiscoverSectionTabs from '~/features/discover/components/section-tabs.vue';

const { t } = useI18n();
useHead({ title: () => t('discover.title') });

onMounted(() => track(AnalyticsEvent.DECK_VIEWED));

/** MAT-11: the second swiper sees "It's a match" right after the swipe. */
const itsAMatch = useItsAMatch();
function onMatch({ matchId, conversationId, isSuperLike, card }: DeckMatch) {
  itsAMatch.show({ matchId, conversationId, isSuperLike, other: card });
}

/** DIS-117: a new passport city (or home) starts the deck again from there. */
const deckKey = ref(0);
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <h1 class="sr-only">{{ $t('discover.title') }}</h1>
    <DiscoverSectionTabs />
    <div class="mx-auto flex w-full max-w-sm flex-wrap items-start justify-between gap-2">
      <DiscoverPassportPicker @changed="deckKey++" />
      <DiscoverBoostStatus class="min-w-0 flex-1" />
    </div>
    <DiscoverDeck :key="deckKey" @match="onMatch" />
  </section>
</template>
