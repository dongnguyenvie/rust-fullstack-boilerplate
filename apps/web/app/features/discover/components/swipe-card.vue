<script setup lang="ts">
import { SwipeAction } from '~/graphql';
import type { ProfileCardData } from '~/features/profile-card/profile-card-types';
import { computed, ref, watch } from 'vue';
import ProfileCard from '~/features/profile-card/components/profile-card.vue';

/**
 * One card of the deck (WEB-1). The top card follows the pointer (mouse,
 * touch, pen) with a slight rotation and shows LIKE / NOPE / SUPER LIKE as the
 * offset grows. Released past 30 % of its width (or height, upwards), or
 * flicked faster than 0.5 px/ms, it flies out and emits `swiped`; otherwise it
 * springs back. Buttons and keys call `throwOut` for the same flight. With
 * reduced motion the flight is a short fade (WEB-6).
 */
const props = defineProps<{
  profile: ProfileCardData;
  /** 0 = top card; the two behind sit a little smaller and lower. */
  depth: number;
  reducedMotion: boolean;
  /** How far the top card is from committing (0–1), so the next one grows into place. */
  lift?: number;
  /** Asked before a released drag commits; false springs the card back (a spent allowance). */
  allow?: (action: SwipeAction) => boolean;
}>();
const emit = defineEmits<{
  /** The flight started: input is ignored until `swiped` (WEB-5). */
  leave: [action: SwipeAction];
  swiped: [action: SwipeAction];
  open: [];
  drag: [progress: number];
}>();
const photoIndex = defineModel<number>('photoIndex', { default: 0 });

const COMMIT_RATIO = 0.3;
const FLICK_PX_PER_MS = 0.5;
const FLY_MS = 300;
const FADE_MS = 150;
const DRAG_SLOP_PX = 6;

const el = ref<HTMLElement | null>(null);
const dx = ref(0);
const dy = ref(0);
const dragging = ref(false);
const leaving = ref<SwipeAction | null>(null);
/** Set once the pointer moved: the click that ends a drag must not step the photo. */
let moved = false;
let pointerId: number | null = null;
let start = { x: 0, y: 0 };
let last = { x: 0, y: 0, t: 0 };
let velocity = { x: 0, y: 0 };

const size = () => ({ w: el.value?.offsetWidth || 360, h: el.value?.offsetHeight || 480 });
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Which way the current offset points, and how close it is to committing. */
const intent = computed(() => {
  const { w, h } = size();
  const up = -dy.value > Math.abs(dx.value);
  if (up) return { action: SwipeAction.SUPER_LIKE, progress: clamp01(-dy.value / (h * COMMIT_RATIO)) };
  const action = dx.value >= 0 ? SwipeAction.LIKE : SwipeAction.PASS;
  return { action, progress: clamp01(Math.abs(dx.value) / (w * COMMIT_RATIO)) };
});

const stamps = computed(() => {
  const { action, progress } = intent.value;
  const show = leaving.value ?? (progress > 0.05 ? action : null);
  const opacity = leaving.value ? 1 : progress;
  return {
    like: show === SwipeAction.LIKE ? opacity : 0,
    pass: show === SwipeAction.PASS ? opacity : 0,
    superLike: show === SwipeAction.SUPER_LIKE ? opacity : 0,
  };
});

watch(
  () => intent.value.progress,
  (progress) => {
    if (props.depth === 0) emit('drag', leaving.value ? 1 : progress);
  },
);

const style = computed(() => {
  if (props.depth > 0) {
    const lift = props.depth === 1 ? (props.lift ?? 0) : 0;
    const step = props.depth - lift;
    return {
      transform: `translateY(${step * 12}px) scale(${1 - step * 0.04})`,
      transition: props.reducedMotion ? 'none' : 'transform 200ms ease-out',
    };
  }
  const rotate = (dx.value / size().w) * 15;
  const fade = props.reducedMotion && leaving.value;
  return {
    transform:
      props.reducedMotion && !dragging.value && !leaving.value
        ? undefined
        : `translate(${dx.value}px, ${dy.value}px) rotate(${rotate}deg)`,
    opacity: fade ? 0 : 1,
    transition: dragging.value
      ? 'none'
      : fade
        ? `opacity ${FADE_MS}ms linear`
        : leaving.value
          ? `transform ${FLY_MS}ms ease-in`
          : 'transform 300ms cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  };
});

function onPointerDown(event: PointerEvent) {
  if (props.depth !== 0 || leaving.value || pointerId !== null) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  pointerId = event.pointerId;
  moved = false;
  start = { x: event.clientX - dx.value, y: event.clientY - dy.value };
  last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
  velocity = { x: 0, y: 0 };
  dragging.value = true;
}

function onPointerMove(event: PointerEvent) {
  if (event.pointerId !== pointerId) return;
  dx.value = event.clientX - start.x;
  dy.value = event.clientY - start.y;
  // Captured only once it is a drag, so a plain click still reaches the photo halves and the info button.
  if (!moved && Math.hypot(dx.value, dy.value) > DRAG_SLOP_PX) {
    moved = true;
    el.value?.setPointerCapture(event.pointerId);
  }
  const dt = event.timeStamp - last.t;
  if (dt > 0) {
    velocity = { x: (event.clientX - last.x) / dt, y: (event.clientY - last.y) / dt };
    last = { x: event.clientX, y: event.clientY, t: event.timeStamp };
  }
}

function onPointerUp(event: PointerEvent) {
  if (event.pointerId !== pointerId) return;
  pointerId = null;
  dragging.value = false;
  if (event.type === 'pointercancel') return springBack();
  const { action, progress } = intent.value;
  const flick =
    action === SwipeAction.SUPER_LIKE
      ? -velocity.y > FLICK_PX_PER_MS
      : Math.abs(velocity.x) > FLICK_PX_PER_MS && Math.sign(velocity.x) === Math.sign(dx.value);
  const commit = progress >= 1 || (moved && flick);
  if (commit && (props.allow?.(action) ?? true)) throwOut(action);
  else springBack();
}

/** A drag that ends in a click must not reach the photo halves underneath. */
function onClickCapture(event: MouseEvent) {
  if (!moved) return;
  moved = false;
  event.stopPropagation();
  event.preventDefault();
}

function springBack() {
  dx.value = 0;
  dy.value = 0;
}

/**
 * Flies the card out in the action's direction and emits `swiped` when it has
 * gone. Returns false when the card is already leaving (WEB-5).
 */
function throwOut(action: SwipeAction): boolean {
  if (leaving.value) return false;
  const { w, h } = size();
  const away = Math.max(window.innerWidth, w * 2);
  leaving.value = action;
  dragging.value = false;
  emit('leave', action);
  if (!props.reducedMotion) {
    if (action === SwipeAction.SUPER_LIKE) {
      dx.value = dx.value * 0.5;
      dy.value = -Math.max(window.innerHeight, h * 2);
    } else {
      const sign = action === SwipeAction.LIKE ? 1 : -1;
      dx.value = sign * away;
      dy.value = dy.value + velocity.y * 100;
    }
  }
  setTimeout(() => emit('swiped', action), props.reducedMotion ? FADE_MS : FLY_MS);
  return true;
}

defineExpose({ throwOut });
</script>

<template>
  <div
    ref="el"
    class="absolute inset-0 select-none"
    :class="depth === 0 ? 'cursor-grab touch-none active:cursor-grabbing' : 'pointer-events-none'"
    :style="style"
    :aria-hidden="depth > 0 || undefined"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @click.capture="onClickCapture"
  >
    <ProfileCard v-model:photo-index="photoIndex" :profile="profile" class="h-full" @open="emit('open')" />

    <div
      v-if="profile.superLikedYou"
      class="pointer-events-none absolute left-4 top-6 flex items-center gap-1 rounded-full bg-super-like px-3 py-1 text-2xs font-extrabold uppercase tracking-wide text-white shadow-md"
    >
      {{ $t('discover.superLikedYou') }}
    </div>

    <div class="pointer-events-none absolute inset-0" aria-hidden="true">
      <span
        class="absolute left-5 top-12 -rotate-[14deg] rounded-[0.625rem] border-[3px] border-like px-3 py-1.5 text-28 font-extrabold uppercase leading-none tracking-[0.06em] text-like"
        :style="{ opacity: stamps.like }"
      >
        {{ $t('discover.stamps.like') }}
      </span>
      <span
        class="absolute right-5 top-12 rotate-[14deg] rounded-[0.625rem] border-[3px] border-pass px-3 py-1.5 text-28 font-extrabold uppercase leading-none tracking-[0.06em] text-pass"
        :style="{ opacity: stamps.pass }"
      >
        {{ $t('discover.stamps.pass') }}
      </span>
      <span
        class="absolute inset-x-0 bottom-36 mx-auto w-fit -rotate-6 rounded-[0.625rem] border-[3px] border-super-like px-3 py-1.5 text-center text-28 font-extrabold uppercase leading-none tracking-[0.06em] text-super-like"
        :style="{ opacity: stamps.superLike }"
      >
        {{ $t('discover.stamps.superLike') }}
      </span>
    </div>
  </div>
</template>
