<script setup lang="ts">
import { Heart, RotateCcw, Star, X, Zap } from 'lucide-vue-next';
import { SwipeAction } from '@repo/core';
import type { SwipeLimits } from '~/core/api/__generated__/member/models';
import { computed, ref } from 'vue';
import { SubscriptionsUpsellDialog } from '~/features/subscriptions';
import { useCountdown } from '~/shared/composables/use-countdown';

/**
 * The round buttons under the deck (WEB-2): rewind, pass, super like, like,
 * Boost. Pass and like are the large ones. A spent allowance shows its
 * countdown under the button (WEB-7); the button still works and opens the
 * limit dialog. Boost opens the "Get it in the app" dialog (DIS-107).
 */
const props = defineProps<{
  limits: SwipeLimits | null;
  /** Paid: rewind is available whenever the API allows it (DIS-51..53). */
  entitled: boolean;
  /** No card to swipe, or one is flying out. */
  disabled: boolean;
  /** A card is flying out or a rewind is running; rewind also works on an empty deck. */
  busy: boolean;
}>();
const emit = defineEmits<{ swipe: [action: SwipeAction]; rewind: [] }>();

const likesOut = computed(() => props.limits?.likesRemaining === 0);
const superOut = computed(() => props.limits?.superLikesRemaining === 0);
const likeCountdown = useCountdown(() => (likesOut.value ? props.limits?.likesResetAt : null));
const superCountdown = useCountdown(() => (superOut.value ? props.limits?.superLikesResetAt : null));
const rewindDisabled = computed(() => props.busy || (props.entitled && !props.limits?.canRewind));
const boostOpen = ref(false);

const ROUND =
  'relative flex items-center justify-center rounded-full bg-card shadow-md transition-transform hover:scale-[1.08] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100';
const SMALL = `${ROUND} size-11.5`;
const LARGE = `${ROUND} size-15.5`;
</script>

<template>
  <div class="flex items-start justify-center gap-3.5">
    <div class="flex flex-col items-center gap-1 pt-2">
      <button
        type="button"
        :class="[SMALL, 'text-gold']"
        :aria-label="$t('discover.actions.rewind')"
        :disabled="rewindDisabled"
        @click="emit('rewind')"
      >
        <RotateCcw class="size-6" stroke-width="2.4" />
      </button>
    </div>

    <button
      type="button"
      :class="[LARGE, 'text-pass']"
      :aria-label="$t('discover.actions.pass')"
      :disabled="disabled"
      @click="emit('swipe', SwipeAction.PASS)"
    >
      <X class="size-7.5" stroke-width="2.8" />
    </button>

    <div class="flex flex-col items-center gap-1 pt-2">
      <button
        type="button"
        :class="[SMALL, 'text-super-like', { 'opacity-60': superOut }]"
        :aria-label="$t('discover.actions.superLike')"
        :disabled="disabled"
        @click="emit('swipe', SwipeAction.SUPER_LIKE)"
      >
        <Star class="size-6 fill-current" stroke-width="1.5" />
        <span
          v-if="
            limits &&
            limits.superLikesRemaining !== null &&
            limits.superLikesRemaining !== undefined &&
            !superOut
          "
          class="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-super-like text-3xs font-extrabold text-white"
          :aria-label="
            $t('discover.superLikesLeft', { count: limits.superLikesRemaining }, limits.superLikesRemaining)
          "
        >
          {{ limits.superLikesRemaining }}
        </span>
      </button>
      <span v-if="superOut" class="font-mono text-2xs tabular-nums text-muted-foreground">
        {{ superCountdown.label.value }}
      </span>
    </div>

    <div class="flex flex-col items-center gap-1">
      <button
        type="button"
        :class="[LARGE, 'text-like', { 'opacity-60': likesOut }]"
        :aria-label="$t('discover.actions.like')"
        :disabled="disabled"
        @click="emit('swipe', SwipeAction.LIKE)"
      >
        <Heart class="size-7.5 fill-current" stroke-width="1.5" />
      </button>
      <span v-if="likesOut" class="font-mono text-2xs tabular-nums text-muted-foreground">
        {{ likeCountdown.label.value }}
      </span>
    </div>

    <div class="flex flex-col items-center gap-1 pt-2">
      <button
        type="button"
        :class="[SMALL, 'text-boost']"
        :aria-label="$t('discover.boost.inApp')"
        @click="boostOpen = true"
      >
        <Zap class="size-6 fill-current" stroke-width="1.5" />
      </button>
    </div>
    <SubscriptionsUpsellDialog v-model:open="boostOpen" entry="boost" />
  </div>
</template>
