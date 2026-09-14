<script setup lang="ts">
import { OverlayScrollbarsComponent } from 'overlayscrollbars-vue';

/**
 * A scroll box whose scrollbar looks the same on every OS — Windows otherwise
 * reserves real layout width for a grey native bar, which inside a dropdown or
 * a sidebar list is wide enough to crowd the content.
 *
 * Only for self-contained boxes. Do not reach for this to scroll the page
 * itself: initialising the plugin on <body> re-parents the document into its
 * own scroll container and IntersectionObserver stops firing for everything
 * inside it. The page scrollbar is styled with CSS in assets/css/main.css.
 */
withDefaults(defineProps<{ maxHeightClass?: string }>(), { maxHeightClass: '' });
</script>

<template>
  <OverlayScrollbarsComponent
    :class="maxHeightClass"
    :options="{
      scrollbars: { theme: 'os-theme-hf', autoHide: 'leave', autoHideDelay: 400 },
      overflow: { x: 'hidden' },
    }"
    defer
  >
    <slot />
  </OverlayScrollbarsComponent>
</template>
