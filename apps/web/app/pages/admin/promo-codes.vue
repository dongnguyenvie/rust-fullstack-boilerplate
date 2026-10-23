<script setup lang="ts">
import View from '~/views/admin/promo-codes/view.vue';
import { definePageMeta } from '#imports';

/** Promo codes (subscriptions.md SUB-28): redeemed / max, expiry and the active switch, plus a create form. */
definePageMeta({ layout: 'admin' });
</script>

<template>
  <View />
</template>
