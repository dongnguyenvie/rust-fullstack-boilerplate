<script setup lang="ts">
import { ROUTES } from '~/config/routes';
import { mainPhoto, matchExpiry, type MatchItem } from '../matches-types';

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

const now = useMinuteClock();
const expiries = computed(() => new Map(props.items.map((item) => [item.id, matchExpiry(item, now.value)])));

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
        :class="[size === 'sm' ? 'h-24 w-[4.5rem]' : 'h-32 w-24', item.isSuperLike && !expiries.get(item.id) ? 'ring-2 ring-super-like' : '']"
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
        <MatchesExpiryRing
          v-if="expiries.get(item.id)"
          :fraction="expiries.get(item.id)!.fraction"
          :soon="expiries.get(item.id)!.soon"
          :super-like="item.isSuperLike"
        />
      </span>
      <span v-if="expiries.get(item.id)?.soon" class="max-w-24 truncate text-xs font-semibold text-destructive">
        {{ $t('matches.expiry.soon') }}
      </span>
      <span v-else class="max-w-24 truncate text-xs font-semibold">{{ item.other.firstName }}</span>
    </NuxtLink>
  </div>
</template>
