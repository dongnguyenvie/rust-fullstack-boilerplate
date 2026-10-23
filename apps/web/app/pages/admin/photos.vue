<script setup lang="ts">
import View from '~/views/admin/photos/view.vue';
import { definePageMeta } from '#imports';

/**
 * Photo review queue (admin.md Screens, MOD-14, ADM-29): a grid with the
 * screening labels and confidences; Approve / Reject per photo, `A` / `R` on
 * the focused one, arrows to move, Space to select, bulk approve.
 */
definePageMeta({ layout: 'admin' });
</script>

<template>
  <View />
</template>
