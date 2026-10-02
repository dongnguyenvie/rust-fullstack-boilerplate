<script setup lang="ts">
import { Pause, Play } from 'lucide-vue-next';
import { SIGNED_URL_FRESH_MS, VOICE_WAVEFORM_SAMPLES } from '../chat-types';
import { claimPlayback, formatVoiceTime, releasePlayback } from '../voice-playback';

/**
 * A voice note (CHA-83, CHA-85): play / pause, the waveform bars filling
 * with progress, and the time left. Starting one pauses any other. A signed
 * URL that has expired, or is older than 4 minutes when played, asks for a
 * fresh one (`expired`) and plays once it arrives (NOL-78).
 */
const props = defineProps<{ url: string | null; durationMs: number | null; waveform: number[]; mine: boolean }>();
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
const totalMs = computed(() => props.durationMs ?? (audio && Number.isFinite(audio.duration) ? audio.duration * 1000 : 0));
const progress = computed(() => (totalMs.value ? Math.min(1, positionMs.value / totalMs.value) : 0));
const remaining = computed(() => formatVoiceTime(playing.value || positionMs.value ? totalMs.value - positionMs.value : totalMs.value));

/** No samples (scrubbed or not metered): flat bars. */
const bars = computed(() => (props.waveform.length ? props.waveform : Array.from({ length: VOICE_WAVEFORM_SAMPLES }, () => 20)));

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
  if (!audio && !props.url.startsWith('blob:') && Date.now() - urlAt > SIGNED_URL_FRESH_MS && !awaitingFresh) return askFresh();
  audio ??= load(props.url);
  if (playing.value) audio.pause();
  else void audio.play().catch(() => {});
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
    class="flex items-center gap-3 rounded-3xl px-3 py-2"
    :class="mine ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'"
  >
    <button
      type="button"
      class="flex size-9 shrink-0 items-center justify-center rounded-full focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      :class="mine ? 'bg-primary-foreground/20' : 'bg-background'"
      :disabled="!url"
      :aria-label="playing ? $t('chat.voice.pause') : $t('chat.voice.play')"
      @click="toggle"
    >
      <Pause v-if="playing" class="size-4 fill-current" />
      <Play v-else class="size-4 fill-current" />
    </button>
    <span class="flex h-8 w-40 items-center gap-px" aria-hidden="true">
      <span
        v-for="(value, index) in bars"
        :key="index"
        class="min-w-0.5 flex-1 rounded-full transition-colors"
        :class="
          (index + 0.5) / bars.length <= progress
            ? mine
              ? 'bg-primary-foreground'
              : 'bg-primary'
            : mine
              ? 'bg-primary-foreground/40'
              : 'bg-muted-foreground/40'
        "
        :style="{ height: `${Math.max(12, value)}%` }"
      />
    </span>
    <span class="w-9 shrink-0 text-right text-xs tabular-nums">{{ remaining }}</span>
  </div>
</template>
