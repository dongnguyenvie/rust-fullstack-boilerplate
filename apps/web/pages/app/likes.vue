<script setup lang="ts">
import { Star } from 'lucide-vue-next';

definePageMeta({ layout: 'app' });
</script>

<template>
  <SharedPagePlaceholder page-key="app.likes" :icon="Star" />
</template>
