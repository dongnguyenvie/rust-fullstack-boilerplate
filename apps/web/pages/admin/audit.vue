<script setup lang="ts">
import { ScrollText } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder page-key="admin.auditLog" :icon="ScrollText" />
</template>
