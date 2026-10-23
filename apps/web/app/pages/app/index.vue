<script setup lang="ts">
import { ROUTES } from '~/core/navigation/routes';

// The app opens on the deck, like the mobile app's first tab.
definePageMeta({ redirect: ROUTES.app.discover });
</script>

<template>
  <div />
</template>
