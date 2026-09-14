<script setup lang="ts">
import { MessageCircle } from 'lucide-vue-next';

definePageMeta({ layout: 'app' });
</script>

<template>
  <SharedPagePlaceholder page-key="app.chat" :icon="MessageCircle" />
</template>
