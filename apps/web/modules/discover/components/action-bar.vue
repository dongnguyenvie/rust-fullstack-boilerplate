<script setup lang="ts">
import { Heart, RotateCcw, Star, X } from 'lucide-vue-next';
import { SwipeAction, type SwipeLimitsFieldsFragment } from '~/graphql/graphql';
import { useResetCountdown } from '../composables/use-reset-countdown';

/**
 * The round buttons under the deck (WEB-2): rewind, pass, super like, like.
 * A spent allowance shows its countdown under the button (WEB-7); the button
 * still works and opens the limit dialog.
 */
const props = defineProps<{
  limits: SwipeLimitsFieldsFragment | null;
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
const likeCountdown = useResetCountdown(() => (likesOut.value ? props.limits?.likesResetAt : null));
const superCountdown = useResetCountdown(() => (superOut.value ? props.limits?.superLikesResetAt : null));
const rewindDisabled = computed(() => props.busy || (props.entitled && !props.limits?.canRewind));
</script>

<template>
  <div class="flex items-start justify-center gap-4">
    <div class="flex flex-col items-center gap-1 pt-2">
      <button
        type="button"
        class="flex size-12 items-center justify-center rounded-full bg-card text-amber-500 shadow-lg transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
        :aria-label="$t('discover.actions.rewind')"
        :disabled="rewindDisabled"
        @click="emit('rewind')"
      >
        <RotateCcw class="size-5" stroke-width="2.5" />
      </button>
    </div>

    <button
      type="button"
      class="flex size-16 items-center justify-center rounded-full bg-card text-pass shadow-lg transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
      :aria-label="$t('discover.actions.pass')"
      :disabled="disabled"
      @click="emit('swipe', SwipeAction.PASS)"
    >
      <X class="size-8" stroke-width="2.5" />
    </button>

    <div class="flex flex-col items-center gap-1 pt-2">
      <button
        type="button"
        class="relative flex size-12 items-center justify-center rounded-full bg-card text-super-like shadow-lg transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
        :class="{ 'opacity-60': superOut }"
        :aria-label="$t('discover.actions.superLike')"
        :disabled="disabled"
        @click="emit('swipe', SwipeAction.SUPER_LIKE)"
      >
        <Star class="size-5" stroke-width="2.5" />
        <span
          v-if="limits && limits.superLikesRemaining !== null && limits.superLikesRemaining !== undefined && !superOut"
          class="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-super-like text-[10px] font-bold text-white"
          :aria-label="$t('discover.superLikesLeft', { count: limits.superLikesRemaining }, limits.superLikesRemaining)"
        >
          {{ limits.superLikesRemaining }}
        </span>
      </button>
      <span v-if="superOut" class="font-mono text-[11px] tabular-nums text-muted-foreground">
        {{ superCountdown.label.value }}
      </span>
    </div>

    <div class="flex flex-col items-center gap-1">
      <button
        type="button"
        class="flex size-16 items-center justify-center rounded-full bg-card text-like shadow-lg transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
        :class="{ 'opacity-60': likesOut }"
        :aria-label="$t('discover.actions.like')"
        :disabled="disabled"
        @click="emit('swipe', SwipeAction.LIKE)"
      >
        <Heart class="size-8" stroke-width="2.5" />
      </button>
      <span v-if="likesOut" class="font-mono text-[11px] tabular-nums text-muted-foreground">
        {{ likeCountdown.label.value }}
      </span>
    </div>
  </div>
</template>
