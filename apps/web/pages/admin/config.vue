<script setup lang="ts">
import { Settings } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder page-key="admin.config" :icon="Settings" />
</template>
