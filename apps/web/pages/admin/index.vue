<script setup lang="ts">
import { LayoutDashboard } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder page-key="admin.dashboard" :icon="LayoutDashboard" />
</template>
