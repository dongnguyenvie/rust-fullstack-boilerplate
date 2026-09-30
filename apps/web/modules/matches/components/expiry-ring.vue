<script setup lang="ts">
/**
 * MAT-67: countdown ring drawn along the inside edge of a new-match photo
 * (rounded like the tile). The arc is the time left out of the window; it
 * turns red under 6 hours. Super Like matches keep their colour on the arc.
 */
const props = defineProps<{ fraction: number; soon: boolean; superLike?: boolean }>();

const STROKE = 3;
const arcClass = computed(() => (props.soon ? 'text-destructive' : props.superLike ? 'text-super-like' : 'text-primary'));
const geometry = {
  x: STROKE / 2,
  y: STROKE / 2,
  rx: 16 - STROKE / 2,
  style: { width: `calc(100% - ${STROKE}px)`, height: `calc(100% - ${STROKE}px)` },
};
</script>

<template>
  <svg class="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
    <rect v-bind="geometry" fill="none" class="text-background/70" stroke="currentColor" :stroke-width="STROKE" />
    <rect
      v-bind="geometry"
      fill="none"
      :class="arcClass"
      stroke="currentColor"
      :stroke-width="STROKE"
      stroke-linecap="round"
      pathLength="1"
      :stroke-dasharray="`${fraction} 1`"
    />
  </svg>
</template>
