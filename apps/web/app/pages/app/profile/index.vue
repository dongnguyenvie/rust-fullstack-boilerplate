<script setup lang="ts">
import View from '~/views/app/profile/index/view.vue';
import { definePageMeta } from '#imports';

/**
 * Edit profile: photos, video and Spotify on the left, fields on the right
 * from `lg` up, one column on phones. Photo changes save as they happen
 * (WEB-31..34); the fields save together from the sticky bar, shown once
 * something changed. The video and Spotify sections (PRO-154, PRO-166) also
 * apply at once.
 */
definePageMeta({ layout: 'app', wide: true });
</script>

<template>
  <View />
</template>
