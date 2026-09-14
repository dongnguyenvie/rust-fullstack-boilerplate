<script setup lang="ts">
import { LifeBuoy } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder page-key="admin.support" :icon="LifeBuoy" />
</template>
