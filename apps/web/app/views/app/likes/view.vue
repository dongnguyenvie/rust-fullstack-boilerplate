<script setup lang="ts">
import { useHead, useI18n } from '#imports';
import MatchesLikesYouGrid from '~/features/matches/components/likes-you-grid.vue';

const { t } = useI18n();
useHead({ title: () => t('matches.likesYou.title') });
</script>

<template>
  <section class="flex flex-col gap-4 px-4 py-4 sm:px-6 md:py-8">
    <h1 class="text-2xl font-extrabold">{{ $t('matches.likesYou.title') }}</h1>
    <MatchesLikesYouGrid />
  </section>
</template>
