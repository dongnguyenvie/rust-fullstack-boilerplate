<script setup lang="ts">
import View from '~/views/app/matches/[id]/view.vue';

definePageMeta({ layout: 'app' });
const route = useRoute();
</script>

<template>
  <View :id="String(route.params.id)" />
</template>
