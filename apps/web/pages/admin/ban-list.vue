<script setup lang="ts">
import { Ban } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder i18n-key="admin.banList" :icon="Ban" />
</template>
