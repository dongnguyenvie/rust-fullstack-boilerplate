<script setup lang="ts">
import { Flag } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder page-key="admin.reports" :icon="Flag" />
</template>
