<script setup lang="ts">
import { User } from 'lucide-vue-next';

definePageMeta({ layout: 'app' });
</script>

<template>
  <SharedPagePlaceholder page-key="app.profile" :icon="User" />
</template>
