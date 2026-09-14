<script setup lang="ts">
import { Settings } from 'lucide-vue-next';

definePageMeta({ layout: 'app' });
</script>

<template>
  <SharedPagePlaceholder page-key="app.settings" :icon="Settings" />
</template>
