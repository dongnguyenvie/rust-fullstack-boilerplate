<script setup lang="ts">
import { computed } from 'vue';

/**
 * MAT-67: countdown ring around a new-match avatar (mockup section 05). The
 * arc is the time left out of the window, clockwise from the top, over a
 * hairline track; it turns red under 6 hours. Super Like matches keep their
 * colour on the arc.
 */
const props = defineProps<{ fraction: number; soon: boolean; superLike?: boolean }>();

const STROKE = 3;
const R = 50 - STROKE / 2;
const arcClass = computed(() =>
  props.soon ? 'text-destructive' : props.superLike ? 'text-super-like' : 'text-[var(--rose-500)]',
);
</script>

<template>
  <svg
    class="pointer-events-none absolute inset-0 size-full -rotate-90"
    viewBox="0 0 100 100"
    aria-hidden="true"
  >
    <circle
      cx="50"
      cy="50"
      :r="R"
      fill="none"
      class="text-border"
      stroke="currentColor"
      :stroke-width="STROKE"
      vector-effect="non-scaling-stroke"
    />
    <circle
      cx="50"
      cy="50"
      :r="R"
      fill="none"
      :class="arcClass"
      stroke="currentColor"
      :stroke-width="STROKE"
      vector-effect="non-scaling-stroke"
      stroke-linecap="round"
      pathLength="1"
      :stroke-dasharray="`${fraction} 1`"
    />
  </svg>
</template>
