<script setup lang="ts">
import { computed, watch } from 'vue';

/**
 * A member's photos one at a time, with a segment bar per photo. Clicking the
 * left or right half steps back or forward; the index is a model so the deck
 * can drive it from the keyboard (WEB-3).
 */
const props = defineProps<{ photos: readonly { id: string; url: string }[]; name?: string | null }>();
const index = defineModel<number>('index', { default: 0 });

const current = computed(() => props.photos[Math.min(index.value, props.photos.length - 1)] ?? null);

function step(delta: number) {
  const next = index.value + delta;
  if (next >= 0 && next < props.photos.length) index.value = next;
}

watch(
  () => props.photos.length,
  (length) => {
    if (index.value >= length) index.value = Math.max(0, length - 1);
  },
);
</script>

<template>
  <div class="relative size-full overflow-hidden bg-muted">
    <img
      v-if="current"
      :key="current.id"
      :src="current.url"
      :alt="$t('profileCard.photoAlt', { name: name ?? '', position: index + 1, total: photos.length })"
      class="size-full object-cover"
      draggable="false"
    />
    <div v-else class="flex size-full items-center justify-center text-sm text-muted-foreground">
      {{ $t('profileCard.noPhotos') }}
    </div>

    <div v-if="photos.length > 1" class="absolute inset-x-3 top-2.5 flex gap-1" aria-hidden="true">
      <span
        v-for="(photo, i) in photos"
        :key="photo.id"
        class="h-[3px] flex-1 rounded-full"
        :class="i === index ? 'bg-white' : 'bg-white/45'"
      />
    </div>

    <template v-if="photos.length > 1">
      <button
        type="button"
        class="absolute inset-y-0 left-0 w-1/2 cursor-w-resize focus-visible:outline-none"
        :aria-label="$t('profileCard.previousPhoto')"
        :disabled="index === 0"
        @click.stop="step(-1)"
      />
      <button
        type="button"
        class="absolute inset-y-0 right-0 w-1/2 cursor-e-resize focus-visible:outline-none"
        :aria-label="$t('profileCard.nextPhoto')"
        :disabled="index >= photos.length - 1"
        @click.stop="step(1)"
      />
    </template>
  </div>
</template>
