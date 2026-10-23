<script setup lang="ts">
import { useChatInbox } from '~/features/chat/composables/use-chat-inbox';
import { useMatches } from '~/features/matches/composables/use-matches';
import { useLikesYou } from '~/features/matches/composables/use-likes-you';
import { Heart, MessageCircle } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { mainPhoto } from '~/features/matches/matches-types';
import { computed } from 'vue';
import { useHead, useI18n } from '#imports';
import { NuxtLink } from '#components';
import ChatConversationList from '~/features/chat/components/conversation-list.vue';
import MatchesNewMatchesRow from '~/features/matches/components/new-matches-row.vue';
import SharedEmptyState from '~/shared/components/empty-state.vue';
import SharedInlineError from '~/shared/components/inline-error.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';

const { t } = useI18n();
useHead({ title: () => t('matches.title') });

const matches = useMatches();
const inbox = useChatInbox();
const likes = useLikesYou();

const likesImage = computed(() => {
  const result = likes.result.value;
  if (!result) return null;
  return result.unlocked ? mainPhoto(result.profiles[0]?.profile) : (result.previews[0]?.imageUrl ?? null);
});
</script>

<template>
  <section class="flex flex-col gap-6 px-4 py-4 sm:px-6 md:py-8">
    <h1 class="text-2xl font-extrabold">{{ $t('matches.title') }}</h1>

    <template v-if="matches.status.value === 'loading'">
      <div class="flex gap-3 overflow-hidden">
        <Skeleton v-for="n in 5" :key="n" class="size-[4.125rem] shrink-0 rounded-full" />
      </div>
      <div class="flex flex-col gap-3">
        <div v-for="n in 4" :key="n" class="flex items-center gap-3">
          <Skeleton class="size-14 rounded-full" />
          <div class="flex flex-1 flex-col gap-2">
            <Skeleton class="h-4 w-1/3" />
            <Skeleton class="h-3 w-2/3" />
          </div>
        </div>
      </div>
    </template>

    <SharedLoadError v-else-if="matches.status.value === 'error'" @retry="matches.refresh" />

    <SharedEmptyState
      v-else-if="!matches.items.value.length && !likes.count.value"
      :icon="Heart"
      :title="$t('matches.empty.title')"
      :description="$t('matches.empty.body')"
    >
      <Button as-child class="rounded-full">
        <NuxtLink :to="ROUTES.app.discover">{{ $t('matches.empty.action') }}</NuxtLink>
      </Button>
    </SharedEmptyState>

    <template v-else>
      <SharedInlineError
        v-if="matches.refreshError.value"
        :failure="matches.refreshError.value"
        @retry="matches.refresh"
      />
      <div class="flex flex-col gap-3">
        <h2 class="text-xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
          {{ $t('matches.newMatches') }}
        </h2>
        <MatchesNewMatchesRow
          v-if="matches.newMatches.value.length || likes.count.value"
          :items="matches.newMatches.value"
          :likes-count="likes.count.value"
          :likes-image-url="likesImage"
          :has-more="matches.hasMore.value"
          @more="matches.loadMore"
        />
        <p v-else class="text-sm text-muted-foreground">{{ $t('matches.empty.newBody') }}</p>
        <SharedInlineError
          v-if="matches.loadMoreError.value"
          :failure="matches.loadMoreError.value"
          @retry="matches.loadMore"
        />
      </div>

      <div class="flex flex-col gap-3">
        <h2 class="text-xs font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
          {{ $t('matches.messages') }}
        </h2>
        <ChatConversationList v-if="inbox.items.value.length" :items="inbox.items.value" />
        <SharedEmptyState
          v-else
          :icon="MessageCircle"
          :title="$t('matches.empty.messagesTitle')"
          :description="$t('matches.empty.messagesBody')"
          class="py-8"
        />
        <Button
          v-if="inbox.hasMore.value"
          variant="outline"
          class="mx-auto rounded-full"
          :disabled="inbox.loadingMore.value"
          @click="inbox.loadMore"
        >
          {{ $t('matches.loadMore') }}
        </Button>
        <SharedInlineError
          v-if="inbox.loadMoreError.value"
          :failure="inbox.loadMoreError.value"
          @retry="inbox.loadMore"
        />
      </div>
    </template>
  </section>
</template>
