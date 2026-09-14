<script setup lang="ts">
import { Heart } from 'lucide-vue-next';

definePageMeta({ layout: 'app' });

const route = useRoute();
const id = computed(() => String(route.params.id));
</script>

<template>
  <SharedPagePlaceholder page-key="app.matchDetail" :icon="Heart" :params="{ id }" />
</template>
