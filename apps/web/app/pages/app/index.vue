<script setup lang="ts">
import { ROUTES } from '~/core/navigation/routes';
import View from '~/views/app/index/view.vue';
import { definePageMeta } from '#imports';

// The app opens on the deck, like the mobile app's first tab.
definePageMeta({ redirect: ROUTES.app.discover });
</script>

<template>
  <View />
</template>
