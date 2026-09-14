<script setup lang="ts">
// The Heart Flint mark as a loading indicator: the logo tile from the header
// with a slow ring spinning around it. Deliberately calm — no
// pulsing or scaling — so long loads don't feel frantic.
const props = withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg'; label?: string }>(), {
  size: 'md',
});

const SIZES = {
  sm: { ring: 'size-12', box: 'size-8 rounded-lg p-1.5' },
  md: { ring: 'size-16', box: 'size-11 rounded-xl p-2' },
  lg: { ring: 'size-20', box: 'size-14 rounded-2xl p-2.5' },
} as const;

const sizeClasses = computed(() => SIZES[props.size]);
</script>

<template>
  <div
    role="status"
    :aria-label="props.label ?? $t('common.loading')"
    class="relative inline-flex items-center justify-center"
    :class="sizeClasses.ring"
  >
    <span
      aria-hidden="true"
      class="absolute inset-0 animate-spin rounded-full border-2 border-primary/15 border-t-primary [animation-duration:1.4s] motion-reduce:animate-none"
    />
    <span
      class="flex items-center justify-center bg-primary text-primary-foreground shadow-sm shadow-primary/20"
      :class="sizeClasses.box"
    >
      <SharedBrandMark class="size-full" />
    </span>
  </div>
</template>
