<script setup lang="ts">
import { Heart } from 'lucide-vue-next';

definePageMeta({ layout: 'app' });
</script>

<template>
  <SharedPagePlaceholder page-key="app.matches" :icon="Heart" />
</template>
