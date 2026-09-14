<script setup lang="ts">
import { Flag } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const id = computed(() => String(route.params.id));
</script>

<template>
  <SharedPagePlaceholder page-key="admin.reportDetail" :icon="Flag" :params="{ id }" />
</template>
