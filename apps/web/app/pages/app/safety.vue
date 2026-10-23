<script setup lang="ts">
import View from '~/views/app/safety/view.vue';
import { definePageMeta } from '#imports';

/**
 * Safety center (WEB-70): report someone the member was matched with in the
 * last 180 days, whoever ended it (SAF-13); Report is the only action. Links
 * to the Community Guidelines and support.
 */
definePageMeta({ layout: 'app' });
</script>

<template>
  <View />
</template>
