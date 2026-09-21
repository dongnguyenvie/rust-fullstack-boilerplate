<script setup lang="ts">
import { Heart } from 'lucide-vue-next';
import { ROUTES } from '~/config/routes';
import { likesCountLabel } from '../matches-types';

/**
 * The Likes-you tile at the head of the new matches row (MAT-26): the count
 * on a blurred liker image (or the first liker's photo for Gold).
 */
const props = defineProps<{ count: number; imageUrl: string | null; size?: 'sm' | 'md' }>();
const label = computed(() => likesCountLabel(props.count));
</script>

<template>
  <NuxtLink
    :to="ROUTES.app.likes"
    class="group flex shrink-0 flex-col items-center gap-1.5"
    :aria-label="$t('matches.likesYou.tileLabel', { count: label }, count)"
  >
    <span
      class="relative flex items-center justify-center overflow-hidden rounded-2xl border-2 border-warning bg-muted"
      :class="size === 'sm' ? 'h-24 w-[4.5rem]' : 'h-32 w-24'"
    >
      <img v-if="imageUrl" :src="imageUrl" alt="" class="absolute inset-0 size-full scale-110 object-cover blur-md" />
      <span class="relative flex size-10 items-center justify-center rounded-full bg-warning text-sm font-bold text-warning-foreground shadow">
        {{ label }}
      </span>
    </span>
    <span class="flex items-center gap-1 text-xs font-semibold">
      <Heart class="size-3 text-warning" fill="currentColor" />
      {{ $t('matches.likesYou.tile') }}
    </span>
  </NuxtLink>
</template>
