<script setup lang="ts">
definePageMeta({ layout: 'app' });

const { t } = useI18n();
useHead({ title: () => `${t('matches.likesYou.title')} · ${t('brand.name')}` });
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <h1 class="text-2xl font-extrabold">{{ $t('matches.likesYou.title') }}</h1>
    <MatchesLikesYouGrid />
  </section>
</template>
