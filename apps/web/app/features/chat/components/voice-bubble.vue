<script setup lang="ts">
import { MESSAGE_LIMITS } from '@repo/core';
import { Pause, Play } from 'lucide-vue-next';
import { ignoreError } from '~/core/analytics/report-error';
import { SIGNED_URL_FRESH_MS } from '../chat-types';
import { claimPlayback, releasePlayback } from '../voice-playback';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { formatDuration } from '~/shared/utils/format-duration';

/**
 * A voice note (CHA-83, CHA-85): play / pause, the waveform bars filling
 * with progress, and the time left. Starting one pauses any other. A signed
 * URL that has expired, or is older than 4 minutes when played, asks for a
 * fresh one (`expired`) and plays once it arrives (NOL-78).
 */
const props = defineProps<{
  url: string | null;
  durationMs: number | null;
  waveform: number[];
  mine: boolean;
}>();
const emit = defineEmits<{ expired: [] }>();

const playing = ref(false);
const positionMs = ref(0);
let audio: HTMLAudioElement | null = null;
let frame = 0;
/** When `url` arrived; a blob URL (my pending note) never expires. */
let urlAt = Date.now();
/** A fresh URL was asked for since `url` arrived; play it when it comes. */
let awaitingFresh = false;

/** WebM often reports no duration, so the length the sender measured wins. */
const totalMs = computed(
  () => props.durationMs ?? (audio && Number.isFinite(audio.duration) ? audio.duration * 1000 : 0),
);
const progress = computed(() => (totalMs.value ? Math.min(1, positionMs.value / totalMs.value) : 0));
const remaining = computed(() =>
  formatDuration(playing.value || positionMs.value ? totalMs.value - positionMs.value : totalMs.value, {
    round: 'up',
  }),
);

/** No samples (scrubbed or not metered): flat bars. */
const bars = computed(() =>
  props.waveform.length
    ? props.waveform
    : Array.from({ length: MESSAGE_LIMITS.voiceWaveformSamples }, () => 20),
);

function tick() {
  if (!audio) return;
  positionMs.value = audio.currentTime * 1000;
  if (playing.value) frame = requestAnimationFrame(tick);
}

function teardown() {
  cancelAnimationFrame(frame);
  if (!audio) return;
  audio.pause();
  releasePlayback(audio);
  audio = null;
  playing.value = false;
  positionMs.value = 0;
}

function load(url: string): HTMLAudioElement {
  const element = new Audio(url);
  element.preload = 'auto';
  element.addEventListener('play', () => {
    claimPlayback(element);
    playing.value = true;
    frame = requestAnimationFrame(tick);
  });
  element.addEventListener('pause', () => {
    playing.value = false;
    cancelAnimationFrame(frame);
  });
  element.addEventListener('ended', () => {
    playing.value = false;
    positionMs.value = 0;
    releasePlayback(element);
  });
  element.addEventListener('error', () => {
    teardown();
    askFresh();
  });
  return element;
}

function askFresh() {
  if (awaitingFresh) return;
  awaitingFresh = true;
  emit('expired');
}

function toggle() {
  if (!props.url) return;
  if (!audio && !props.url.startsWith('blob:') && Date.now() - urlAt > SIGNED_URL_FRESH_MS && !awaitingFresh)
    return askFresh();
  audio ??= load(props.url);
  if (playing.value) audio.pause();
  else void audio.play().catch(ignoreError('a pause or the next play() interrupts the pending one'));
}

// A refreshed signed URL (or the server copy replacing my local one) starts over.
watch(
  () => props.url,
  (url) => {
    teardown();
    urlAt = Date.now();
    const resume = awaitingFresh;
    awaitingFresh = false;
    if (resume && url) toggle();
  },
);
onBeforeUnmount(teardown);
</script>

<template>
  <div
    class="flex items-center gap-2.5 rounded-[1.25rem] px-3 py-2"
    :class="
      mine
        ? 'rounded-br-md bg-plum text-white'
        : 'rounded-bl-md border border-border bg-card text-card-foreground'
    "
  >
    <button
      type="button"
      class="flex size-7.5 shrink-0 items-center justify-center rounded-full focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      :class="mine ? 'bg-white/25' : 'bg-plum-50 text-accent-foreground'"
      :disabled="!url"
      :aria-label="playing ? $t('chat.voice.pause') : $t('chat.voice.play')"
      @click="toggle"
    >
      <Pause v-if="playing" class="size-3.5 fill-current" />
      <Play v-else class="size-3.5 fill-current" />
    </button>
    <span class="flex h-5.5 w-36 items-center gap-0.5" aria-hidden="true">
      <span
        v-for="(value, index) in bars"
        :key="index"
        class="w-[3px] min-w-0 flex-1 rounded-full transition-colors"
        :class="
          (index + 0.5) / bars.length <= progress
            ? mine
              ? 'bg-white'
              : 'bg-primary'
            : mine
              ? 'bg-white/45'
              : 'bg-muted-foreground/40'
        "
        :style="{ height: `${Math.max(12, value)}%` }"
      />
    </span>
    <span class="w-9 shrink-0 text-right text-xs tabular-nums opacity-85">{{ remaining }}</span>
  </div>
</template>
