<script setup lang="ts">
import View from '~/views/admin/verifications/view.vue';
import { definePageMeta } from '#imports';

/**
 * Selfie verification queue (admin.md Screens, MOD-66): the selfie, the pose it
 * should show and the member's approved photos side by side. `A` approves, `R`
 * rejects with a reason; the open request is claimed (MOD-12).
 */
definePageMeta({ layout: 'admin' });
</script>

<template>
  <View />
</template>
