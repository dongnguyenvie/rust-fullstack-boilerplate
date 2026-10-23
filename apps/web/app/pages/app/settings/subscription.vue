<script setup lang="ts">
import View from '~/views/app/settings/subscription/view.vue';
import { definePageMeta } from '#imports';

/** Settings → Subscription: plan status and where to manage it (WEB-16). */
definePageMeta({ layout: 'app' });
</script>

<template>
  <View />
</template>
