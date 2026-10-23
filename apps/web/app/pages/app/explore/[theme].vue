<script setup lang="ts">
import View from '~/views/app/explore/[theme]/view.vue';
import { definePageMeta, useRoute } from '#imports';

definePageMeta({ layout: 'app' });
const route = useRoute();
</script>

<template>
  <View :theme="String(route.params.theme ?? '')" />
</template>
