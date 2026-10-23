<script setup lang="ts">
import { Heart } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { likesCountLabel } from '../matches-types';
import { computed } from 'vue';
import { NuxtLink } from '#components';

/**
 * The Likes-you tile at the head of the new matches row (MAT-26): the count
 * on a gold disc over a blurred liker image (or the first liker's photo for
 * Gold), the same size as the new-match avatars next to it.
 */
const props = defineProps<{ count: number; imageUrl: string | null; size?: 'sm' | 'md' }>();
const label = computed(() => likesCountLabel(props.count));
</script>

<template>
  <NuxtLink
    :to="ROUTES.app.likes"
    class="group flex shrink-0 flex-col items-center gap-1.5"
    :class="size === 'sm' ? 'w-[4.5rem]' : 'w-[4.125rem]'"
    :aria-label="$t('matches.likesYou.tileLabel', { count: label }, count)"
  >
    <span
      class="relative flex items-center justify-center overflow-hidden rounded-full bg-[linear-gradient(135deg,var(--gold),var(--orange-400))] transition-transform group-hover:scale-105"
      :class="size === 'sm' ? 'size-[4.5rem]' : 'size-[4.125rem]'"
    >
      <img
        v-if="imageUrl"
        :src="imageUrl"
        alt=""
        class="absolute inset-0 size-full scale-110 object-cover opacity-35 blur-[2px]"
      />
      <span class="relative text-lg font-extrabold text-white drop-shadow-sm">{{ label }}</span>
    </span>
    <span class="flex max-w-full items-center gap-1 truncate text-2xs font-bold">
      <Heart class="size-3 shrink-0 text-gold" fill="currentColor" />
      {{ $t('matches.likesYou.tile') }}
    </span>
  </NuxtLink>
</template>
