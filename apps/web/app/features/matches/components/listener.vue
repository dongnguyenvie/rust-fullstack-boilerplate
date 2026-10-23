<script setup lang="ts">
import { useMatchEvents } from '../composables/use-match-events';

/** Live match events (MAT-40, MAT-41), mounted once in the app layout with the "It's a match" dialog. */
useMatchEvents();
</script>

<template>
  <MatchesItsAMatchDialog />
</template>
