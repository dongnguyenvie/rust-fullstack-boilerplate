<script setup lang="ts">
import { ShieldAlert } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });
</script>

<template>
  <SharedPagePlaceholder page-key="admin.flags" :icon="ShieldAlert" />
</template>
