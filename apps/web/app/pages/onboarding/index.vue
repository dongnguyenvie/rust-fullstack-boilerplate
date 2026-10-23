<script setup lang="ts">
import View from '~/views/onboarding/index/view.vue';
import { definePageMeta } from '#imports';

/** PRO-1: the six steps, resumed at the server's next step (PRO-2). */
definePageMeta({ layout: 'auth' });
</script>

<template>
  <View />
</template>
