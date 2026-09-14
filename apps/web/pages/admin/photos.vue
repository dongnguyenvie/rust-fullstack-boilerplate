<script setup lang="ts">
import { Images } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder page-key="admin.photos" :icon="Images" />
</template>
