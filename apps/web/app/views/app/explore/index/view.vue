<script setup lang="ts">
import { useHead, useI18n } from '#imports';
import DiscoverExploreThemes from '~/features/discover/components/explore-themes.vue';
import DiscoverSectionTabs from '~/features/discover/components/section-tabs.vue';

const { t } = useI18n();
useHead({ title: () => t('discover.explore.title') });
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <DiscoverSectionTabs />
    <div>
      <h1 class="text-2xl font-extrabold">{{ $t('discover.explore.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ $t('discover.explore.subtitle') }}</p>
    </div>
    <DiscoverExploreThemes />
  </section>
</template>
