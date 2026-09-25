<script setup lang="ts">
import { ROUTES } from '~/config/routes';
import { mainPhoto, type MatchItem } from '../matches-types';

/**
 * MAT-20 "New matches": matches with no message yet as a horizontal row of
 * photos, newest first, after the Likes-you tile. Loads the next page when
 * the row is scrolled to its end.
 */
const props = defineProps<{
  items: MatchItem[];
  likesCount: number;
  likesImageUrl: string | null;
  hasMore?: boolean;
  size?: 'sm' | 'md';
}>();
const emit = defineEmits<{ more: [] }>();

function onScroll(event: Event) {
  const el = event.target as HTMLElement;
  if (props.hasMore && el.scrollLeft + el.clientWidth >= el.scrollWidth - 48) emit('more');
}
</script>

<template>
  <div class="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2" @scroll.passive="onScroll">
    <MatchesLikesYouTile v-if="likesCount > 0" :count="likesCount" :image-url="likesImageUrl" :size="size" />
    <NuxtLink
      v-for="item in items"
      :key="item.id"
      :to="ROUTES.app.match(item.id)"
      class="flex shrink-0 flex-col items-center gap-1.5"
    >
      <span
        class="relative overflow-hidden rounded-2xl bg-muted"
        :class="[size === 'sm' ? 'h-24 w-[4.5rem]' : 'h-32 w-24', item.isSuperLike ? 'ring-2 ring-super-like' : '']"
      >
        <img
          v-if="mainPhoto(item.other)"
          :src="mainPhoto(item.other)!"
          :alt="item.other.firstName ?? ''"
          class="size-full object-cover"
          loading="lazy"
        />
        <span v-if="item.isNew" class="absolute right-1.5 top-1.5 size-3 rounded-full border-2 border-background bg-primary" />
        <span
          v-if="item.other.recentlyActive"
          class="absolute bottom-1.5 right-1.5 size-3 rounded-full border-2 border-background bg-like"
          :aria-label="$t('profileCard.recentlyActive')"
        />
      </span>
      <span class="max-w-24 truncate text-xs font-semibold">{{ item.other.firstName }}</span>
    </NuxtLink>
  </div>
</template>
