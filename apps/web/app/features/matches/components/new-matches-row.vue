<script setup lang="ts">
import { useNow } from '@vueuse/core';
import { mainPhoto, matchExpiry, matchTileTo, type MatchItem } from '../matches-types';
import { computed } from 'vue';
import { NuxtLink } from '#components';
import MatchesExpiryRing from '~/features/matches/components/expiry-ring.vue';
import MatchesLikesYouTile from '~/features/matches/components/likes-you-tile.vue';

/**
 * MAT-20 "New matches": matches with no message yet as a horizontal row of
 * photos, newest first, after the Likes-you tile. Loads the next page when
 * the row is scrolled to its end. A match with `expiresAt` gets a countdown
 * ring and, under 6 hours left, "Expires soon" in place of the name (MAT-67).
 */
const props = defineProps<{
  items: MatchItem[];
  likesCount: number;
  likesImageUrl: string | null;
  hasMore?: boolean;
  size?: 'sm' | 'md';
}>();
const emit = defineEmits<{ more: [] }>();

// MAT-67: match countdowns move once a minute.
const now = useNow({ interval: 60_000 });
const expiries = computed(
  () => new Map(props.items.map((item) => [item.id, matchExpiry(item, now.value.getTime())])),
);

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
      :to="matchTileTo(item)"
      class="group flex shrink-0 flex-col items-center gap-1.5"
      :class="size === 'sm' ? 'w-[4.5rem]' : 'w-[4.125rem]'"
    >
      <span
        class="relative block rounded-full"
        :class="[
          size === 'sm' ? 'size-[4.5rem]' : 'size-[4.125rem]',
          item.isSuperLike && !expiries.get(item.id) ? 'ring-2 ring-super-like' : '',
        ]"
      >
        <span
          class="absolute inset-[3px] overflow-hidden rounded-full bg-muted transition-transform group-hover:scale-105"
        >
          <img
            v-if="mainPhoto(item.other)"
            :src="mainPhoto(item.other)!"
            :alt="item.other.firstName ?? ''"
            class="size-full object-cover"
            loading="lazy"
          />
        </span>
        <MatchesExpiryRing
          v-if="expiries.get(item.id)"
          :fraction="expiries.get(item.id)!.fraction"
          :soon="expiries.get(item.id)!.soon"
          :super-like="item.isSuperLike"
        />
        <span
          v-if="item.isNew"
          class="absolute right-0 top-0 size-3.5 rounded-full border-2 border-background bg-brand"
        />
        <span
          v-if="item.other.recentlyActive"
          class="absolute bottom-0.5 right-0.5 size-3 rounded-full border-2 border-background bg-like"
          :aria-label="$t('profileCard.recentlyActive')"
        />
      </span>
      <span
        v-if="expiries.get(item.id)?.soon"
        class="max-w-full truncate text-2xs font-bold text-destructive"
      >
        {{ $t('matches.expiry.soon') }}
      </span>
      <span v-else class="max-w-full truncate text-2xs font-bold">{{ item.other.firstName }}</span>
    </NuxtLink>
  </div>
</template>
