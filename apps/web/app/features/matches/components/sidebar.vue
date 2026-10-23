<script setup lang="ts">
import { useMatches } from '../composables/use-matches';
import { useLikesYou } from '../composables/use-likes-you';
import { useNow } from '@vueuse/core';
import { mainPhoto, matchExpiry, matchTileTo } from '../matches-types';
import { computed, ref } from 'vue';
import { NuxtLink } from '#components';
import MatchesExpiryRing from '~/features/matches/components/expiry-ring.vue';
import MatchesLikesYouTile from '~/features/matches/components/likes-you-tile.vue';
import SharedInlineError from '~/shared/components/inline-error.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/shared/ui/tabs';

/**
 * Desktop sidebar (≥ 1024 px) like Tinder web: Matches and Messages tabs next
 * to the nav rail on every member page, so a match is one click away while
 * swiping. The Messages tab is the `messages` slot, filled by the app layout
 * with the chat list, so matches never imports chat.
 */
const matches = useMatches();
const likes = useLikesYou();
const tab = ref<'matches' | 'messages'>('matches');
// MAT-67: countdown ring and "Expires soon" on new matches.
// MAT-67: match countdowns move once a minute.
const now = useNow({ interval: 60_000 });
const expiries = computed(
  () => new Map(matches.newMatches.value.map((item) => [item.id, matchExpiry(item, now.value.getTime())])),
);

const likesImage = computed(() => {
  const result = likes.result.value;
  if (!result) return null;
  return result.unlocked ? mainPhoto(result.profiles[0]?.profile) : (result.previews[0]?.imageUrl ?? null);
});
</script>

<template>
  <aside class="sticky top-0 h-[100dvh] w-80 shrink-0 flex-col border-r border-border bg-card">
    <Tabs v-model="tab" class="flex min-h-0 flex-1 flex-col gap-0">
      <TabsList class="m-3 grid grid-cols-2 rounded-full border border-border bg-secondary">
        <TabsTrigger value="matches" class="rounded-full font-bold">{{
          $t('matches.sidebar.matches')
        }}</TabsTrigger>
        <TabsTrigger value="messages" class="rounded-full font-bold">{{
          $t('matches.sidebar.messages')
        }}</TabsTrigger>
      </TabsList>

      <div class="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <div v-if="matches.status.value === 'loading'" class="grid grid-cols-3 gap-2">
          <Skeleton v-for="n in 6" :key="n" class="mx-auto size-[4.5rem] rounded-full" />
        </div>
        <SharedLoadError v-else-if="matches.status.value === 'error'" @retry="matches.refresh" />

        <TabsContent v-else-if="tab === 'matches'" value="matches" class="mt-0">
          <div
            v-if="matches.newMatches.value.length || likes.count.value"
            class="grid grid-cols-3 justify-items-center gap-x-2 gap-y-4 pt-1"
          >
            <MatchesLikesYouTile
              v-if="likes.count.value"
              :count="likes.count.value"
              :image-url="likesImage"
              size="sm"
            />
            <NuxtLink
              v-for="item in matches.newMatches.value"
              :key="item.id"
              :to="matchTileTo(item)"
              class="group flex w-[4.5rem] flex-col items-center gap-1.5"
            >
              <span class="relative block size-[4.5rem] rounded-full">
                <span
                  class="absolute inset-[3px] overflow-hidden rounded-full bg-muted transition-transform group-hover:scale-105"
                >
                  <img
                    v-if="mainPhoto(item.other)"
                    :src="mainPhoto(item.other)!"
                    alt=""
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
                  v-if="item.other.recentlyActive"
                  class="absolute bottom-0.5 right-0.5 size-3 rounded-full border-2 border-card bg-like"
                  :aria-label="$t('profileCard.recentlyActive')"
                />
              </span>
              <span
                class="max-w-full truncate text-2xs font-bold"
                :class="{ 'text-destructive': expiries.get(item.id)?.soon }"
              >
                {{ expiries.get(item.id)?.soon ? $t('matches.expiry.soon') : item.other.firstName }}
              </span>
            </NuxtLink>
          </div>
          <p v-else class="px-2 py-8 text-center text-sm text-muted-foreground">
            {{ $t('matches.empty.newBody') }}
          </p>
          <Button
            v-if="matches.hasMore.value"
            variant="ghost"
            size="sm"
            class="mt-3 w-full"
            :disabled="matches.loadingMore.value"
            @click="matches.loadMore"
          >
            {{ $t('matches.loadMore') }}
          </Button>
          <SharedInlineError
            v-if="matches.loadMoreError.value"
            :failure="matches.loadMoreError.value"
            @retry="matches.loadMore"
          />
        </TabsContent>

        <TabsContent v-else value="messages" class="mt-0">
          <slot name="messages" />
        </TabsContent>
      </div>
    </Tabs>
  </aside>
</template>
