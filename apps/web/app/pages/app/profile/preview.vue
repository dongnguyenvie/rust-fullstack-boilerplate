<script setup lang="ts">
import View from '~/views/app/profile/preview/view.vue';
import { definePageMeta } from '#imports';

/**
 * PRO-40: my card and full profile exactly as the deck shows them (prompts,
 * an approved video and Spotify included, PRO-143..166). Phones see
 * the card and open the full profile from it; from `lg` up both sit side by side.
 */
definePageMeta({ layout: 'app', wide: true });
</script>

<template>
  <View />
</template>
