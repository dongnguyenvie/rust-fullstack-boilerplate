<script setup lang="ts">
import { useItsAMatch } from '../composables/use-its-a-match';
import { useLikesYou } from '../composables/use-likes-you';
import { ErrorCode } from '@repo/core';
import { Heart, Lock, Star, X } from 'lucide-vue-next';
import { useMutation } from 'villus';
import { SwipeAction, SwipeDocument } from '~/graphql';
import { operationFailure } from '~/core/graphql/graphql-errors';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import type { ProfileCardData } from '~/modules/profile-card/profile-card-types';
import { likesCountLabel, mainPhoto, toCard } from '../matches-types';

/**
 * Likes you (MAT-25..29, MAT-44). Free and Plus: the count and up to 10
 * blurred tiles with a "Gold in the app" note — the web sells nothing
 * (WEB-16). Gold: the likers as cards, super likes first; a card opens the
 * full profile, and like or pass is a normal swipe (a like matches at once).
 */
const errorMessage = useErrorMessage('matches.likesYou');
const likes = useLikesYou();
const itsAMatch = useItsAMatch();
const swipeMutation = useMutation(SwipeDocument);

const selected = ref<ProfileCardData | null>(null);
const photoIndex = ref(0);
const sheetOpen = computed({
  get: () => selected.value !== null,
  set: (open) => {
    if (!open) selected.value = null;
  },
});
const upsellOpen = ref(false);

function openProfile(card: ProfileCardData) {
  photoIndex.value = 0;
  selected.value = card;
}

async function swipe(card: ProfileCardData, action: SwipeAction) {
  selected.value = null;
  likes.drop(card.userId);
  const { data, error } = await swipeMutation.execute({ input: { targetId: card.userId, action } });
  if (data) {
    const match = data.swipe.match;
    if (match) {
      itsAMatch.show({ matchId: match.matchId, conversationId: match.conversationId ?? null, isSuperLike: match.isSuperLike, other: card });
    }
    return;
  }
  const failure = operationFailure(error);
  if (failure.code === ErrorCode.ALREADY_SWIPED || failure.code === ErrorCode.NOT_FOUND) return;
  pushAlert(errorMessage(failure), { status: 'error' });
  void likes.load();
}

const swipeActions = [
  { action: SwipeAction.PASS, icon: X, labelKey: 'discover.actions.pass', class: 'text-pass' },
  { action: SwipeAction.LIKE, icon: Heart, labelKey: 'discover.actions.like', class: 'text-like' },
] as const;
</script>

<template>
  <div class="flex flex-col gap-5">
    <SharedInlineError v-if="likes.refreshError.value" :failure="likes.refreshError.value" @retry="likes.load" />
    <div v-if="likes.status.value === 'loading'" class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Skeleton v-for="n in 6" :key="n" class="aspect-[3/4] rounded-lg" />
    </div>

    <SharedLoadError v-else-if="likes.status.value === 'error'" @retry="likes.load" />

    <SharedEmptyState
      v-else-if="likes.count.value === 0"
      :icon="Heart"
      :title="$t('matches.likesYou.emptyTitle')"
      :description="$t('matches.likesYou.emptyBody')"
    />

    <template v-else-if="!likes.unlocked.value && likes.result.value">
      <p class="text-center text-sm text-muted-foreground">
        {{ $t('matches.likesYou.count', { count: likesCountLabel(likes.count.value) }, likes.count.value) }}
      </p>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <button
          v-for="(preview, index) in likes.result.value.previews"
          :key="index"
          type="button"
          class="relative aspect-[3/4] overflow-hidden rounded-lg bg-muted"
          :aria-label="$t('matches.likesYou.locked')"
          @click="upsellOpen = true"
        >
          <img v-if="preview.imageUrl" :src="preview.imageUrl" alt="" class="absolute inset-0 size-full scale-110 object-cover blur-lg" />
          <Lock class="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow" />
        </button>
      </div>
      <div class="flex flex-col items-center gap-2 rounded-lg border border-gold/45 bg-gold/10 p-5 text-center">
        <p class="font-extrabold">{{ $t('matches.likesYou.goldTitle') }}</p>
        <p class="text-sm text-muted-foreground">{{ $t('matches.likesYou.goldBody') }}</p>
        <Button size="sm" class="rounded-full" @click="upsellOpen = true">{{ $t('matches.likesYou.getGold') }}</Button>
      </div>
    </template>

    <template v-else-if="likes.result.value">
      <p class="text-center text-sm text-muted-foreground">
        {{ $t('matches.likesYou.count', { count: likesCountLabel(likes.count.value) }, likes.count.value) }}
      </p>
      <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <li v-for="like in likes.result.value.profiles" :key="like.profile.userId" class="relative">
          <button
            type="button"
            class="relative block aspect-[3/4] w-full overflow-hidden rounded-lg bg-muted text-left"
            :aria-label="$t('profileCard.label', { name: like.profile.firstName ?? '' })"
            @click="openProfile(toCard(like.profile, like.isSuperLike))"
          >
            <img
              v-if="mainPhoto(like.profile)"
              :src="mainPhoto(like.profile)!"
              alt=""
              class="absolute inset-0 size-full object-cover"
              loading="lazy"
            />
            <span v-if="like.isSuperLike" class="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-card px-2 py-0.5 text-xs font-semibold">
              <Star class="size-3 text-super-like" fill="currentColor" />
              {{ $t('matches.likesYou.superLike') }}
            </span>
            <span class="absolute inset-x-0 bottom-0 bg-photo-overlay px-3 pb-12 pt-8 font-bold text-white">
              {{ like.profile.firstName }}<template v-if="like.profile.age !== null && like.profile.age !== undefined">, {{ like.profile.age }}</template>
            </span>
          </button>
          <div class="absolute inset-x-0 bottom-2 flex justify-center gap-3">
            <button
              v-for="item in swipeActions"
              :key="item.action"
              type="button"
              class="flex size-9 items-center justify-center rounded-full bg-card shadow-md transition-transform hover:scale-[1.08]"
              :class="item.class"
              :aria-label="$t(item.labelKey)"
              @click="swipe(toCard(like.profile, like.isSuperLike), item.action)"
            >
              <component :is="item.icon" class="size-4" stroke-width="2.5" />
            </button>
          </div>
        </li>
      </ul>
      <Button
        v-if="likes.hasMore.value"
        variant="outline"
        class="mx-auto rounded-full"
        :disabled="likes.loadingMore.value"
        @click="likes.loadMore"
      >
        {{ $t('matches.loadMore') }}
      </Button>
      <SharedInlineError v-if="likes.loadMoreError.value" :failure="likes.loadMoreError.value" @retry="likes.loadMore" />
    </template>

    <DiscoverProfileSheet
      v-model:open="sheetOpen"
      v-model:photo-index="photoIndex"
      :profile="selected"
      @swipe="(action) => selected && swipe(selected, action)"
    />

    <SubscriptionsUpsellDialog v-model:open="upsellOpen" entry="likes_you" />
  </div>
</template>
