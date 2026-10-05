<script setup lang="ts">
definePageMeta({ layout: 'app' });

const { t } = useI18n();
useHead({ title: () => `${t('pages.app.explore.title')} · ${t('brand.name')}` });
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <DiscoverSectionTabs />
    <div>
      <h1 class="text-2xl font-extrabold">{{ $t('pages.app.explore.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ $t('pages.app.explore.subtitle') }}</p>
    </div>
    <DiscoverExploreThemes />
  </section>
</template>
