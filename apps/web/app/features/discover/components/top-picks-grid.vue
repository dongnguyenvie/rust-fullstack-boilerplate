<script setup lang="ts">
import { useSwipe } from '../composables/use-swipe';
import { useTopPicks } from '../composables/use-top-picks';
import { ErrorCode } from '@repo/core';
import { Crown, Heart, Lock, MapPin, PauseCircle, Star, X } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { SwipeAction } from '~/graphql';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import type { ProfileCardData } from '~/features/profile-card/profile-card-types';
import type { LimitKind } from '../composables/use-deck';
import { computed, onMounted, ref, watch } from 'vue';
import { NuxtLink } from '#components';
import { pushAlert } from '~/core/shell/alerts-store';
import DiscoverLimitDialog from '~/features/discover/components/limit-dialog.vue';
import DiscoverProfileSheet from '~/features/discover/components/profile-sheet.vue';
import SubscriptionsUpsellDialog from '~/features/subscriptions/components/upsell-dialog.vue';
import SharedEmptyState from '~/shared/components/empty-state.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { useCountdown } from '~/shared/composables/use-countdown';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';

/**
 * Today's Top Picks (DIS-124..126, DIS-134). With Gold every pick is a card
 * that opens the full profile; pass, super like and like are normal swipes
 * with the normal limits. Without it only the first pick is a card and the
 * rest are blurred tiles that point to the app (WEB-16).
 */
const errorMessage = useErrorMessage('discover');
const picks = useTopPicks();
const { swipe: sendSwipe } = useSwipe();

const selected = ref<ProfileCardData | null>(null);
const photoIndex = ref(0);
const sheetOpen = computed({
  get: () => selected.value !== null,
  set: (open) => {
    if (!open) selected.value = null;
  },
});
const upsellOpen = ref(false);
const limitReached = ref<{ kind: LimitKind; resetsAt: string | null } | null>(null);
const limitOpen = computed({
  get: () => limitReached.value !== null,
  set: (open) => {
    if (!open) limitReached.value = null;
  },
});

const countdown = useCountdown(() => picks.result.value?.refreshesAt);
watch(countdown.expired, (expired) => {
  if (expired) void picks.refresh();
});

onMounted(picks.refresh);

function openProfile(card: ProfileCardData) {
  photoIndex.value = 0;
  selected.value = card;
}

async function swipe(card: ProfileCardData, action: SwipeAction) {
  selected.value = null;
  picks.drop(card.userId);
  // DIS-27, DIS-26: swiped already or no longer a candidate comes back as done; the pick stays gone.
  const failure = await sendSwipe(card, action);
  if (!failure) return;
  const resetsAt = typeof failure.extras.resetsAt === 'string' ? failure.extras.resetsAt : null;
  if (failure.code === ErrorCode.LIKE_LIMIT_REACHED) limitReached.value = { kind: 'like', resetsAt };
  else if (failure.code === ErrorCode.SUPER_LIKE_LIMIT_REACHED)
    limitReached.value = { kind: 'superLike', resetsAt };
  else pushAlert(errorMessage(failure), { status: 'error' });
  // The refused pick comes back with the set.
  void picks.refresh();
}

const swipeActions = [
  { action: SwipeAction.PASS, icon: X, labelKey: 'discover.actions.pass', class: 'text-pass' },
  {
    action: SwipeAction.SUPER_LIKE,
    icon: Star,
    labelKey: 'discover.actions.superLike',
    class: 'text-super-like',
  },
  { action: SwipeAction.LIKE, icon: Heart, labelKey: 'discover.actions.like', class: 'text-like' },
] as const;
</script>

<template>
  <div class="flex flex-col gap-5">
    <div v-if="picks.status.value === 'loading'" class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Skeleton v-for="n in 6" :key="n" class="aspect-[3/4] rounded-lg" />
    </div>

    <SharedLoadError v-else-if="picks.status.value === 'error'" @retry="picks.refresh" />

    <SharedEmptyState
      v-else-if="picks.status.value === 'locationRequired'"
      :icon="MapPin"
      :title="$t('discover.location.title')"
      :description="$t('discover.location.body')"
    >
      <Button as-child class="rounded-full">
        <NuxtLink :to="ROUTES.app.discover">{{ $t('discover.topPicks.toDiscover') }}</NuxtLink>
      </Button>
    </SharedEmptyState>

    <SharedEmptyState
      v-else-if="picks.result.value?.paused"
      :icon="PauseCircle"
      :title="$t('discover.paused.title')"
      :description="$t('discover.paused.body')"
    >
      <Button as-child class="rounded-full">
        <NuxtLink :to="ROUTES.app.settings">{{ $t('discover.paused.action') }}</NuxtLink>
      </Button>
    </SharedEmptyState>

    <template v-else-if="picks.result.value">
      <p class="text-center text-sm text-muted-foreground">
        {{ $t('discover.topPicks.refreshesIn') }}
        <span class="font-mono font-semibold tabular-nums text-foreground" role="timer">{{
          countdown.label.value
        }}</span>
      </p>

      <SharedEmptyState
        v-if="picks.result.value.total === 0"
        :icon="Crown"
        :title="$t('discover.topPicks.empty.title')"
        :description="$t('discover.topPicks.empty.body')"
      />

      <ul v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <li v-for="card in picks.result.value.cards" :key="card.userId" class="relative">
          <button
            type="button"
            class="relative block aspect-[3/4] w-full overflow-hidden rounded-lg bg-muted text-left"
            :aria-label="$t('profileCard.label', { name: card.firstName ?? '' })"
            @click="openProfile(card)"
          >
            <img
              v-if="card.photos[0]"
              :src="card.photos[0].url"
              alt=""
              class="absolute inset-0 size-full object-cover"
              loading="lazy"
            />
            <span
              v-if="picks.sharedInterest(card.interests)"
              class="absolute left-2 top-2 rounded-full bg-card px-2 py-0.5 text-xs font-semibold"
            >
              {{ $t(`profile.interests.${picks.sharedInterest(card.interests)}`) }}
            </span>
            <span class="absolute inset-x-0 bottom-0 bg-photo-overlay px-3 pb-12 pt-8 font-bold text-white">
              {{ card.firstName
              }}<template v-if="card.age !== null && card.age !== undefined">, {{ card.age }}</template>
            </span>
          </button>
          <div class="absolute inset-x-0 bottom-2 flex justify-center gap-2">
            <button
              v-for="item in swipeActions"
              :key="item.action"
              type="button"
              class="flex size-9 items-center justify-center rounded-full bg-card shadow-md transition-transform hover:scale-[1.08]"
              :class="item.class"
              :aria-label="$t(item.labelKey)"
              @click="swipe(card, item.action)"
            >
              <component :is="item.icon" class="size-4" stroke-width="2.5" />
            </button>
          </div>
        </li>
        <li v-for="(tile, index) in picks.result.value.locked" :key="`locked-${index}`">
          <button
            type="button"
            class="relative block aspect-[3/4] w-full overflow-hidden rounded-lg bg-muted"
            :aria-label="$t('discover.topPicks.locked')"
            @click="upsellOpen = true"
          >
            <img
              v-if="tile.imageUrl"
              :src="tile.imageUrl"
              alt=""
              class="absolute inset-0 size-full scale-110 object-cover blur-lg"
            />
            <Lock
              class="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-white drop-shadow"
            />
          </button>
        </li>
      </ul>

      <div
        v-if="!picks.result.value.unlocked && picks.result.value.locked.length"
        class="flex flex-col items-center gap-2 rounded-lg border border-gold/45 bg-gold/10 p-5 text-center"
      >
        <p class="font-extrabold">{{ $t('discover.topPicks.goldTitle') }}</p>
        <p class="text-sm text-muted-foreground">{{ $t('discover.topPicks.goldBody') }}</p>
        <Button size="sm" class="rounded-full" @click="upsellOpen = true">{{
          $t('discover.topPicks.seeAll')
        }}</Button>
      </div>
    </template>

    <DiscoverProfileSheet
      v-model:open="sheetOpen"
      v-model:photo-index="photoIndex"
      :profile="selected"
      @swipe="(action) => selected && swipe(selected, action)"
    />
    <DiscoverLimitDialog
      v-if="limitReached"
      v-model:open="limitOpen"
      :kind="limitReached.kind"
      :resets-at="limitReached.resetsAt"
    />
    <SubscriptionsUpsellDialog v-model:open="upsellOpen" entry="top_picks" />
  </div>
</template>
