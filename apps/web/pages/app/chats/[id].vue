<script setup lang="ts">
import { MessagesSquare } from 'lucide-vue-next';

definePageMeta({ layout: 'app' });

const route = useRoute();
const id = computed(() => String(route.params.id));
</script>

<template>
  <SharedPagePlaceholder page-key="app.conversation" :icon="MessagesSquare" :params="{ id }" />
</template>
