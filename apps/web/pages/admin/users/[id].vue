<script setup lang="ts">
import { UserRound } from 'lucide-vue-next';

definePageMeta({ layout: 'admin' });

const route = useRoute();
const id = computed(() => String(route.params.id));
</script>

<template>
  <SharedPagePlaceholder page-key="admin.userDetail" :icon="UserRound" :params="{ id }" />
</template>
