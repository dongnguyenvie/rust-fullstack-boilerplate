<script setup lang="ts">
import { AnalyticsEvent, track } from '~/modules/analytics/analytics';
import type { DeckMatch } from '~/modules/discover/composables/use-deck';
import { pushAlert } from '~/stores/alerts-store';

definePageMeta({ layout: 'app' });

const { t } = useI18n();
useHead({ title: () => `${t('pages.app.discover.title')} · ${t('brand.name')}` });

onMounted(() => track(AnalyticsEvent.DECK_VIEWED));

/** MAT-10: the matches ticket replaces this note with the "It's a match" screen. */
function onMatch({ card }: DeckMatch) {
  pushAlert(t('discover.matched', { name: card.firstName ?? '' }), { status: 'success' });
}
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <h1 class="sr-only">{{ $t('pages.app.discover.title') }}</h1>
    <DiscoverDeck @match="onMatch" />
  </section>
</template>
