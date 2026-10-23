<script setup lang="ts">
import { useHead, useI18n } from '#imports';
import DiscoverSectionTabs from '~/features/discover/components/section-tabs.vue';
import DiscoverTopPicksGrid from '~/features/discover/components/top-picks-grid.vue';

const { t } = useI18n();
useHead({ title: () => t('discover.topPicks.title') });
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <DiscoverSectionTabs />
    <h1 class="text-2xl font-extrabold">{{ $t('discover.topPicks.title') }}</h1>
    <DiscoverTopPicksGrid />
  </section>
</template>
