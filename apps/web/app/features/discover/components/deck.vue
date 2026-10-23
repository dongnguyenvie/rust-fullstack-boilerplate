<script setup lang="ts">
import { ErrorCode } from '@repo/core';
import { useEventListener, usePreferredReducedMotion } from '@vueuse/core';
import { Compass, MapPin, PauseCircle, Sparkles } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { SwipeAction } from '~/graphql';
import { AnalyticsEvent, track } from '~/core/analytics/analytics';
import { useErrorMessage } from '~/core/graphql/composables/use-error-message';
import { useDeck, type DeckMatch } from '../composables/use-deck';
import { useUpdateLocation } from '../composables/use-update-location';
import type SwipeCard from './swipe-card.vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useHead } from '#imports';
import { NuxtLink } from '#components';
import { pushAlert } from '~/core/shell/alerts-store';
import DiscoverActionBar from '~/features/discover/components/action-bar.vue';
import DiscoverLimitDialog from '~/features/discover/components/limit-dialog.vue';
import DiscoverProfileSheet from '~/features/discover/components/profile-sheet.vue';
import DiscoverRewindUpsellDialog from '~/features/discover/components/rewind-upsell-dialog.vue';
import DiscoverSwipeCard from '~/features/discover/components/swipe-card.vue';
import SharedEmptyState from '~/shared/components/empty-state.vue';
import SharedLoadError from '~/shared/components/load-error.vue';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';

/**
 * The Discover deck (DIS-10..54, WEB-1..7): the top three cards, the action
 * buttons, keyboard shortcuts, the full profile sheet, the limit and rewind
 * dialogs, and the empty / widened / paused / no-location states. With
 * `theme` it is that Explore deck (DIS-131, DIS-134).
 */
const props = defineProps<{ theme?: string }>();
const emit = defineEmits<{ match: [match: DeckMatch] }>();

const errorMessage = useErrorMessage('discover');
const deck = useDeck({ onMatch: (match) => emit('match', match), theme: props.theme });
const motion = usePreferredReducedMotion();
const reducedMotion = computed(() => motion.value === 'reduce');

const visible = computed(() => deck.cards.value.slice(0, 3));
const top = computed(() => deck.cards.value[0] ?? null);
const topCard = ref<InstanceType<typeof SwipeCard> | null>(null);
function holdTopCard(el: unknown, depth: number) {
  if (depth === 0 && el) topCard.value = el as InstanceType<typeof SwipeCard>;
}
/** A card is flying out: keys and buttons wait (WEB-5). */
const busy = ref(false);
const lift = ref(0);
const cardPhoto = ref(0);
const profilePhoto = ref(0);
const profileOpen = ref(false);
const upsellOpen = ref(false);
const limitOpen = computed({
  get: () => deck.limitReached.value !== null,
  set: (open) => {
    if (!open) deck.limitReached.value = null;
  },
});

onMounted(deck.refresh);

watch(top, (card, previous) => {
  if (card?.userId === previous?.userId) return;
  busy.value = false;
  lift.value = 0;
  cardPhoto.value = 0;
  profilePhoto.value = 0;
  if (!card) profileOpen.value = false;
});

watch(deck.failure, (failure) => {
  if (failure) pushAlert(errorMessage(failure), { status: 'error' });
});

/** Buttons and keys: same checks as a drag, then the same flight. */
function act(action: SwipeAction) {
  if (busy.value || !top.value || !deck.canSwipe(action)) return;
  profileOpen.value = false;
  topCard.value?.throwOut(action);
}

function onSwiped(action: SwipeAction) {
  void deck.swipe(action);
}

async function rewind() {
  if (busy.value || deck.rewinding.value) return;
  if (!deck.entitled.value) {
    upsellOpen.value = true;
    return;
  }
  if (!deck.limits.value?.canRewind) return;
  const failure = await deck.rewind();
  if (failure?.code === ErrorCode.ENTITLEMENT_REQUIRED) upsellOpen.value = true;
}

function openProfile() {
  if (!top.value || busy.value) return;
  profilePhoto.value = cardPhoto.value;
  profileOpen.value = true;
  track(AnalyticsEvent.PROFILE_OPENED, { source: 'deck' });
}

function stepProfilePhoto(delta: number) {
  const count = top.value?.photos.length ?? 0;
  const next = profilePhoto.value + delta;
  if (next >= 0 && next < count) profilePhoto.value = next;
}

function typingIn(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

/** WEB-4: the hint row under the deck from `lg` up. */
const KEY_HINTS = [
  { key: '←', labelKey: 'discover.keys.pass' },
  { key: '→', labelKey: 'discover.keys.like' },
  { key: '↑', labelKey: 'discover.keys.superLike' },
  { key: 'Space', labelKey: 'discover.keys.open' },
  { key: '⌫', labelKey: 'discover.keys.rewind' },
] as const;

/** WEB-3, WEB-4: shortcuts only when nothing else wants the key. */
useEventListener(window, 'keydown', (event: KeyboardEvent) => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || typingIn(event.target))
    return;
  if (profileOpen.value) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      stepProfilePhoto(event.key === 'ArrowLeft' ? -1 : 1);
    }
    return;
  }
  if (limitOpen.value || upsellOpen.value || document.querySelector('[role="dialog"], [role="alertdialog"]'))
    return;
  if (deck.status.value !== 'ready' || deck.paused.value) return;

  switch (event.key) {
    case 'ArrowLeft':
      act(SwipeAction.PASS);
      break;
    case 'ArrowRight':
      act(SwipeAction.LIKE);
      break;
    case 'ArrowUp':
      act(SwipeAction.SUPER_LIKE);
      break;
    case 'Backspace':
    case 'z':
    case 'Z':
      void rewind();
      break;
    case 'Enter':
    case ' ': {
      // A focused button or link keeps its own Enter / Space.
      const el = event.target as HTMLElement | null;
      if (el?.closest('button, a, [role="button"]')) return;
      openProfile();
      break;
    }
    default:
      return;
  }
  event.preventDefault();
});

/**
 * The next cards' photos load before they are needed: the top card's other
 * photos (for cycling) and the first photo of the two behind it through
 * `<link rel="preload">`, the rest through `Image`.
 */
const preloadLinks = computed(() =>
  deck.cards.value.slice(1, 3).flatMap((card) => (card.photos[0] ? [card.photos[0].url] : [])),
);
useHead({
  link: computed(() =>
    preloadLinks.value.map((href) => ({ rel: 'preload', as: 'image', href, key: `deck-${href}` })),
  ),
});
const preloaded = new Set<string>();
watch(
  () => [
    ...(top.value?.photos.slice(1).map((photo) => photo.url) ?? []),
    ...deck.cards.value.slice(1, 5).flatMap((card) => card.photos.slice(0, 2).map((photo) => photo.url)),
  ],
  (urls) => {
    for (const url of urls) {
      if (preloaded.has(url)) continue;
      preloaded.add(url);
      new Image().src = url;
    }
  },
);

// DIS-24: no stored location. The browser can supply one, as in onboarding (PRO-8).
const { updateLocation } = useUpdateLocation();
const locating = ref(false);
const locationProblem = ref<'denied' | 'unavailable' | null>(null);
async function shareLocation() {
  locationProblem.value = null;
  if (!('geolocation' in navigator)) {
    locationProblem.value = 'unavailable';
    return;
  }
  locating.value = true;
  try {
    const { coords } = await new Promise<GeolocationPosition>((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 15_000, maximumAge: 60_000 }),
    );
    const failure = await updateLocation(coords);
    if (failure) locationProblem.value = 'unavailable';
    else await deck.refresh();
  } catch (error) {
    locationProblem.value =
      (error as GeolocationPositionError | undefined)?.code === 1 ? 'denied' : 'unavailable';
  } finally {
    locating.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col items-center gap-4">
    <Skeleton
      v-if="deck.status.value === 'loading'"
      class="aspect-[3/4] w-full max-w-sm rounded-[1.625rem]"
    />

    <SharedLoadError v-else-if="deck.status.value === 'error'" @retry="deck.refresh" />

    <SharedEmptyState
      v-else-if="deck.status.value === 'locationRequired'"
      :icon="MapPin"
      :title="$t('discover.location.title')"
      :description="
        locationProblem ? $t(`discover.location.${locationProblem}`) : $t('discover.location.body')
      "
    >
      <Button class="rounded-full" :disabled="locating" @click="shareLocation">
        {{ locating ? $t('discover.location.locating') : $t('discover.location.share') }}
      </Button>
    </SharedEmptyState>

    <SharedEmptyState
      v-else-if="deck.paused.value"
      :icon="PauseCircle"
      :title="$t('discover.paused.title')"
      :description="$t('discover.paused.body')"
    >
      <Button as-child class="rounded-full">
        <NuxtLink :to="ROUTES.app.settings">{{ $t('discover.paused.action') }}</NuxtLink>
      </Button>
    </SharedEmptyState>

    <template v-else>
      <p
        v-if="deck.widened.value && top"
        class="flex items-center gap-2 rounded-full bg-muted px-4 py-1.5 text-xs text-muted-foreground"
      >
        <Sparkles class="size-3.5" />
        {{ $t('discover.widened') }}
      </p>

      <section
        v-if="top"
        class="relative aspect-[3/4] w-full max-w-[min(24rem,calc((100dvh-16rem)*3/4))]"
        :aria-label="$t('discover.deckLabel')"
      >
        <DiscoverSwipeCard
          v-for="(card, depth) in visible"
          :key="card.userId"
          :ref="(el) => holdTopCard(el, depth)"
          :photo-index="depth === 0 ? cardPhoto : 0"
          :profile="card"
          :depth="depth"
          :lift="lift"
          :reduced-motion="reducedMotion"
          :allow="deck.canSwipe"
          :style="{ zIndex: 10 - depth }"
          @update:photo-index="
            (index: number) => {
              if (depth === 0) cardPhoto = index;
            }
          "
          @leave="busy = true"
          @drag="lift = $event"
          @swiped="onSwiped"
          @open="openProfile"
        />
        <p class="sr-only" aria-live="polite">
          {{ $t('discover.nowShowing', { name: top.firstName ?? '', age: top.age ?? '' }) }}
        </p>
      </section>

      <Skeleton v-else-if="deck.loadingMore.value" class="aspect-[3/4] w-full max-w-sm rounded-[1.625rem]" />

      <SharedLoadError v-else-if="!deck.exhausted.value" @retry="deck.refresh" />

      <SharedEmptyState
        v-else-if="theme"
        :icon="Compass"
        :title="$t('discover.explore.empty.title')"
        :description="$t('discover.explore.empty.body')"
      >
        <div class="flex flex-wrap justify-center gap-2">
          <Button as-child class="rounded-full">
            <NuxtLink :to="ROUTES.app.explore">{{ $t('discover.explore.empty.back') }}</NuxtLink>
          </Button>
          <Button variant="outline" class="rounded-full" @click="deck.refresh">{{
            $t('discover.empty.refresh')
          }}</Button>
        </div>
      </SharedEmptyState>

      <SharedEmptyState
        v-else
        :icon="Compass"
        :title="$t('discover.empty.title')"
        :description="$t('discover.empty.body')"
      >
        <div class="flex flex-wrap justify-center gap-2">
          <Button as-child class="rounded-full">
            <NuxtLink :to="ROUTES.app.settings">{{ $t('discover.empty.settings') }}</NuxtLink>
          </Button>
          <Button variant="outline" class="rounded-full" @click="deck.refresh">{{
            $t('discover.empty.refresh')
          }}</Button>
        </div>
      </SharedEmptyState>

      <DiscoverActionBar
        :limits="deck.limits.value"
        :entitled="deck.entitled.value"
        :disabled="!top || busy"
        :busy="busy || deck.rewinding.value"
        @swipe="act"
        @rewind="rewind"
      />

      <p
        class="hidden flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground lg:flex"
        aria-hidden="true"
      >
        <span v-for="hint in KEY_HINTS" :key="hint.labelKey">
          <kbd
            class="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-2xs text-foreground"
            >{{ hint.key }}</kbd
          >
          {{ $t(hint.labelKey) }}
        </span>
      </p>
    </template>

    <DiscoverProfileSheet
      v-model:open="profileOpen"
      v-model:photo-index="profilePhoto"
      :profile="top"
      @swipe="act"
    />
    <DiscoverLimitDialog
      v-if="deck.limitReached.value"
      v-model:open="limitOpen"
      :kind="deck.limitReached.value.kind"
      :resets-at="deck.limitReached.value.resetsAt"
      @expired="deck.refreshLimits"
    />
    <DiscoverRewindUpsellDialog v-model:open="upsellOpen" />
  </div>
</template>
