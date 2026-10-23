<script setup lang="ts">
import View from '~/views/maintenance/view.vue';

definePageMeta({ layout: 'default' });
const route = useRoute();
</script>

<template>
  <View :from="route.query.from" />
</template>
