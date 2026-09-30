<script setup lang="ts">
import { ROUTES } from '~/config/routes';
import { mainPhoto, matchExpiry } from '../matches-types';

/**
 * Desktop sidebar (≥ 1024 px) like Tinder web: Matches and Messages tabs next
 * to the nav rail on every member page, so a match is one click away while
 * swiping.
 */
const matches = useMatches();
const inbox = useChatInbox();
const likes = useLikesYou();
const tab = ref<'matches' | 'messages'>('matches');
// MAT-67: countdown ring and "Expires soon" on new matches.
const now = useMinuteClock();
const expiries = computed(() => new Map(matches.newMatches.value.map((item) => [item.id, matchExpiry(item, now.value)])));

const likesImage = computed(() => {
  const result = likes.result.value;
  if (!result) return null;
  return result.unlocked ? mainPhoto(result.profiles[0]?.profile) : (result.previews[0]?.imageUrl ?? null);
});
</script>

<template>
  <aside class="sticky top-0 h-[100dvh] w-80 shrink-0 flex-col border-r border-border bg-card">
    <Tabs v-model="tab" class="flex min-h-0 flex-1 flex-col gap-0">
      <TabsList class="m-3 grid grid-cols-2 rounded-full">
        <TabsTrigger value="matches" class="rounded-full">{{ $t('matches.sidebar.matches') }}</TabsTrigger>
        <TabsTrigger value="messages" class="rounded-full">{{ $t('matches.sidebar.messages') }}</TabsTrigger>
      </TabsList>

      <div class="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <div v-if="matches.status.value === 'loading'" class="grid grid-cols-3 gap-2">
          <Skeleton v-for="n in 6" :key="n" class="h-24 rounded-2xl" />
        </div>
        <SharedLoadError v-else-if="matches.status.value === 'error'" @retry="matches.load" />

        <TabsContent v-else-if="tab === 'matches'" value="matches" class="mt-0">
          <div v-if="matches.newMatches.value.length || likes.count.value" class="grid grid-cols-3 gap-2">
            <MatchesLikesYouTile v-if="likes.count.value" :count="likes.count.value" :image-url="likesImage" size="sm" />
            <NuxtLink
              v-for="item in matches.newMatches.value"
              :key="item.id"
              :to="ROUTES.app.match(item.id)"
              class="relative h-24 overflow-hidden rounded-2xl bg-muted"
            >
              <img v-if="mainPhoto(item.other)" :src="mainPhoto(item.other)!" alt="" class="size-full object-cover" loading="lazy" />
              <span
                v-if="item.other.recentlyActive"
                class="absolute right-1.5 top-1.5 size-3 rounded-full border-2 border-background bg-like"
                :aria-label="$t('profileCard.recentlyActive')"
              />
              <span class="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-foreground/70 px-2 pb-1 pt-4 text-xs font-semibold text-background">
                {{ expiries.get(item.id)?.soon ? $t('matches.expiry.soon') : item.other.firstName }}
              </span>
              <MatchesExpiryRing
                v-if="expiries.get(item.id)"
                :fraction="expiries.get(item.id)!.fraction"
                :soon="expiries.get(item.id)!.soon"
                :super-like="item.isSuperLike"
              />
            </NuxtLink>
          </div>
          <p v-else class="px-2 py-8 text-center text-sm text-muted-foreground">{{ $t('matches.empty.newBody') }}</p>
          <Button
            v-if="matches.hasMore.value"
            variant="ghost"
            size="sm"
            class="mt-2 w-full rounded-full"
            :disabled="matches.loadingMore.value"
            @click="matches.loadMore"
          >
            {{ $t('matches.loadMore') }}
          </Button>
        </TabsContent>

        <TabsContent v-else value="messages" class="mt-0">
          <ChatConversationList v-if="inbox.items.value.length" :items="inbox.items.value" />
          <p v-else class="px-2 py-8 text-center text-sm text-muted-foreground">{{ $t('matches.empty.messagesBody') }}</p>
        </TabsContent>
      </div>
    </Tabs>
  </aside>
</template>
