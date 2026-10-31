<script setup lang="ts">
import { useCalls } from '../composables/use-calls';
import { useSafety } from '~/features/safety';
import type { BackgroundProcessorWrapper } from '@livekit/track-processors';
import { useEventListener, useIntervalFn, useNow } from '@vueuse/core';
import type { LocalAudioTrack, LocalTrack, LocalVideoTrack, RemoteTrack, Room } from 'livekit-client';
import { Flag, Mic, MicOff, PhoneOff, Sparkles, Video, VideoOff } from 'lucide-vue-next';
import { ROUTES } from '~/core/navigation/routes';
import { ReportContext } from '@repo/core';
import { ChatCallStatus } from '~/core/api/__generated__/member/models';
import { reportError } from '~/core/analytics/report-error';
import {
  CALL_DROP_MS,
  CALL_KEEP_ALIVE_MS,
  CALL_RING_GRACE_MS,
  CALL_RING_MS,
  callPhoto,
  formatCallDuration,
  type CallJoin,
  type CallSession,
} from '../calls-types';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { setInterval, useHead, useI18n } from '#imports';
import { Avatar, AvatarFallback, AvatarImage } from '~/shared/ui/avatar';
import { Button } from '~/shared/ui/button';

/**
 * The call screen (CHA-119), full screen over the app: the other member
 * large, my preview in a corner, microphone, camera and background blur
 * (CHA-107, where the browser supports it), End and Report always visible.
 * Camera and microphone are asked for on mount (CHA-120); then, with a
 * LiveKit join, the room is joined and the tracks published (720p,
 * simulcast). The `stub` provider (CHA-106) has no room: only my preview
 * shows, and the rest of the flow runs as usual. While ongoing it sends
 * `keepCallAlive` every 20 s and ends the call when the provider connection
 * stays down 20 s (CHA-113); closing the tab ends it too (CHA-120).
 * livekit-client and the track processors load only here, in the browser.
 */
const props = defineProps<{ session: CallSession }>();

const { t } = useI18n();
const calls = useCalls();
const safety = useSafety();

const call = computed(() => props.session.call);
const notice = computed(() => props.session.notice);
const other = computed(() => call.value.other ?? null);
const name = computed(() => other.value?.firstName ?? t('chat.someone'));
const photo = computed(() => callPhoto(other.value));
const stub = computed(() => !props.session.join?.url || props.session.join.provider === 'stub');

const localEl = ref<HTMLVideoElement | null>(null);
const remoteEl = ref<HTMLVideoElement | null>(null);
const audioBox = ref<HTMLElement | null>(null);

const media = ref<'starting' | 'ready' | 'off'>('starting');
const micOn = ref(true);
const cameraOn = ref(true);
const blurOn = ref(false);
const blurSupported = ref(false);
const blurBusy = ref(false);
const remoteVideo = ref(false);
const remoteCameraOff = ref(false);
const reconnecting = ref(false);

let lk: typeof import('livekit-client') | null = null;
let room: Room | null = null;
let tracks: LocalTrack[] = [];
let videoTrack: LocalVideoTrack | null = null;
let audioTrack: LocalAudioTrack | null = null;
let blur: BackgroundProcessorWrapper | null = null;
let disposed = false;

// ── Media and provider ─────────────────────────────────────────────────

onMounted(async () => {
  lk = await import('livekit-client');
  try {
    tracks = await lk.createLocalTracks({
      audio: true,
      video: { resolution: lk.VideoPresets.h720.resolution },
    });
  } catch {
    // CHA-120: refused (or no device): say how to allow it, and end the call.
    if (!disposed) void calls.end('permission');
    return;
  }
  if (disposed || notice.value) return stopMedia();
  videoTrack =
    (tracks.find((track) => track.kind === lk!.Track.Kind.Video) as LocalVideoTrack | undefined) ?? null;
  audioTrack =
    (tracks.find((track) => track.kind === lk!.Track.Kind.Audio) as LocalAudioTrack | undefined) ?? null;
  media.value = 'ready';
  await nextTick();
  if (videoTrack && localEl.value) videoTrack.attach(localEl.value);
  void detectBlur();
  if (!stub.value && props.session.join) await connect(props.session.join);
});

/** Joins the room and publishes; a token that expired before the join (CHA-105) gets one fresh try. */
async function connect(join: CallJoin, retried = false) {
  if (!lk || !join.url) return;
  const next = new lk.Room({
    adaptiveStream: true,
    dynacast: true,
    publishDefaults: { simulcast: true },
    videoCaptureDefaults: { resolution: lk.VideoPresets.h720.resolution },
  });
  room = next;
  next
    .on(lk.RoomEvent.TrackSubscribed, (track) => attachRemote(track))
    .on(lk.RoomEvent.TrackUnsubscribed, (track) => detachRemote(track))
    .on(lk.RoomEvent.TrackMuted, (publication, participant) => {
      if (participant !== next.localParticipant && publication.kind === lk!.Track.Kind.Video)
        remoteCameraOff.value = true;
    })
    .on(lk.RoomEvent.TrackUnmuted, (publication, participant) => {
      if (participant !== next.localParticipant && publication.kind === lk!.Track.Kind.Video)
        remoteCameraOff.value = false;
    })
    .on(lk.RoomEvent.Reconnecting, () => dropped(true))
    .on(lk.RoomEvent.Reconnected, () => dropped(false))
    .on(lk.RoomEvent.Disconnected, () => {
      // Our own leave, or the room closed at the other end (CHA-112, CHA-115).
      if (room === next && !disposed) void calls.end('ended');
    });
  try {
    await next.connect(join.url, join.token);
  } catch (error) {
    if (room !== next || disposed) return;
    room = null;
    // CHA-105: most often a token that expired before the join; a fresh one gets one more try.
    const fresh = retried ? null : await calls.rejoin();
    if (fresh && !disposed && !notice.value) return connect(fresh, true);
    reportError(error, 'calls.connect');
    if (!disposed) void calls.end('ended');
    return;
  }
  if (room !== next || disposed) return void next.disconnect();
  for (const track of tracks) await next.localParticipant.publishTrack(track);
}

function attachRemote(track: RemoteTrack) {
  if (!lk) return;
  if (track.kind === lk.Track.Kind.Video) {
    if (remoteEl.value) track.attach(remoteEl.value);
    remoteVideo.value = true;
    remoteCameraOff.value = track.isMuted;
  } else if (track.kind === lk.Track.Kind.Audio) {
    audioBox.value?.appendChild(track.attach());
  }
}

function detachRemote(track: RemoteTrack) {
  for (const element of track.detach()) if (element !== remoteEl.value) element.remove();
  if (lk && track.kind === lk.Track.Kind.Video) remoteVideo.value = false;
}

/** CHA-113: down for 20 s → the call ends here. */
let dropTimer: ReturnType<typeof setTimeout> | null = null;
function dropped(down: boolean) {
  reconnecting.value = down;
  if (dropTimer) clearTimeout(dropTimer);
  dropTimer = down ? setTimeout(() => void calls.end('ended'), CALL_DROP_MS) : null;
}

/** Camera and microphone off, room left; safe to call more than once. */
function stopMedia() {
  media.value = 'off';
  if (dropTimer) clearTimeout(dropTimer);
  dropTimer = null;
  const leaving = room;
  room = null;
  if (leaving) void leaving.disconnect();
  if (blur) void videoTrack?.stopProcessor();
  for (const track of tracks) {
    track.detach();
    track.stop();
  }
  tracks = [];
  videoTrack = null;
  audioTrack = null;
  if (audioBox.value) audioBox.value.replaceChildren();
}

// The call is over (any notice): camera and microphone stop at once.
watch(notice, (value) => {
  if (value) stopMedia();
});

// ── Controls ───────────────────────────────────────────────────────────

async function toggleMic() {
  if (!audioTrack) return;
  if (micOn.value) await audioTrack.mute();
  else await audioTrack.unmute();
  micOn.value = !micOn.value;
}

async function toggleCamera() {
  if (!videoTrack) return;
  if (cameraOn.value) await videoTrack.mute();
  else await videoTrack.unmute();
  cameraOn.value = !cameraOn.value;
}

async function detectBlur() {
  try {
    const processors = await import('@livekit/track-processors');
    blurSupported.value = processors.supportsBackgroundProcessors();
  } catch {
    // The processor bundle does not load in this browser: blur is simply not offered.
    blurSupported.value = false;
  }
}

/** CHA-107: LiveKit's background blur processor on my camera. */
async function toggleBlur() {
  if (!videoTrack || blurBusy.value) return;
  blurBusy.value = true;
  try {
    if (blurOn.value) {
      await videoTrack.stopProcessor();
    } else {
      const processors = await import('@livekit/track-processors');
      blur ??= processors.BackgroundBlur(10);
      await videoTrack.setProcessor(blur);
    }
    blurOn.value = !blurOn.value;
  } catch (error) {
    reportError(error, 'calls.blur');
    blurSupported.value = false;
    blurOn.value = false;
  } finally {
    blurBusy.value = false;
  }
}

function hangUp() {
  void calls.end();
}

/** CHA-115: the call ends first (camera and microphone stop), then the report flow opens. */
function report() {
  const target = {
    userId: call.value.outgoing ? call.value.calleeId : call.value.callerId,
    name: other.value?.firstName ?? null,
    context: ReportContext.CHAT,
    conversationId: call.value.conversationId,
    leaveTo: ROUTES.app.chats,
  };
  stopMedia();
  void calls.end();
  safety.openReport(target);
}

// ── Ringing, keep-alive and the timer ──────────────────────────────────

const ringing = computed(() => call.value.status === ChatCallStatus.RINGING);
const ongoing = computed(() => call.value.status === ChatCallStatus.ONGOING);

// CHA-110: the caller stops waiting on its own if MISSED never arrives.
let ringTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  () => ringing.value && call.value.outgoing && !notice.value,
  (waiting) => {
    if (ringTimer) clearTimeout(ringTimer);
    ringTimer = waiting
      ? setTimeout(() => void calls.end('missed'), CALL_RING_MS + CALL_RING_GRACE_MS)
      : null;
  },
  { immediate: true },
);

let aliveTimer: ReturnType<typeof setInterval> | null = null;
watch(
  () => ongoing.value && !notice.value,
  (alive) => {
    if (aliveTimer) clearInterval(aliveTimer);
    aliveTimer = alive ? setInterval(() => void calls.keepAlive(), CALL_KEEP_ALIVE_MS) : null;
  },
  { immediate: true },
);

const now = useNow({ scheduler: (cb) => useIntervalFn(cb, 1000) });
const elapsed = computed(() => {
  const answeredAt = call.value.answeredAt;
  if (!ongoing.value || !answeredAt) return null;
  return formatCallDuration((now.value.getTime() - new Date(answeredAt).getTime()) / 1000);
});

/** What shows under the name while there is no remote picture. */
const statusLine = computed(() => {
  if (notice.value) return t(`calls.notice.${notice.value}`);
  if (ringing.value) return call.value.outgoing ? t('calls.ringing') : t('calls.connecting');
  if (reconnecting.value) return t('calls.reconnecting');
  if (stub.value) return t('calls.stub');
  if (remoteVideo.value && remoteCameraOff.value) return t('calls.cameraOff', { name: name.value });
  return t('calls.connecting');
});
const showRemote = computed(() => remoteVideo.value && !remoteCameraOff.value && !notice.value);

// CHA-120: closing the tab ends the call; so does this screen going away.
useEventListener(window, 'beforeunload', () => calls.endOnUnload());
onBeforeUnmount(() => {
  disposed = true;
  if (ringTimer) clearTimeout(ringTimer);
  if (aliveTimer) clearInterval(aliveTimer);
  stopMedia();
  if (calls.session.value?.call.id === props.session.call.id && !calls.session.value.notice) void calls.end();
});

useHead({ title: () => t('calls.title', { name: name.value }) });
</script>

<template>
  <div
    class="fixed inset-0 z-40 flex flex-col overflow-hidden bg-[var(--night-950)] text-white"
    role="dialog"
    aria-modal="true"
    :aria-label="$t('calls.title', { name })"
  >
    <video
      v-show="showRemote"
      ref="remoteEl"
      autoplay
      playsinline
      class="absolute inset-0 size-full object-cover"
    />
    <div ref="audioBox" class="hidden" />

    <div
      v-if="!showRemote"
      class="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <Avatar class="size-32" :class="{ 'motion-safe:animate-pulse': ringing && !notice }">
        <AvatarImage v-if="photo" :src="photo" :alt="name" />
        <AvatarFallback class="bg-white/10 text-4xl text-white">{{ name[0] }}</AvatarFallback>
      </Avatar>
      <p class="text-2xl font-semibold">{{ name }}</p>
      <p class="text-white/70" role="status">{{ statusLine }}</p>
      <template v-if="notice === 'permission'">
        <p class="max-w-sm text-sm text-white/70">{{ $t('calls.permission.body') }}</p>
        <Button variant="secondary" class="rounded-full" @click="calls.close()">{{
          $t('calls.permission.close')
        }}</Button>
      </template>
    </div>

    <header class="relative flex items-center justify-center p-4 pt-[calc(1rem+env(safe-area-inset-top))]">
      <span
        v-if="elapsed && !notice"
        class="rounded-full bg-black/40 px-3 py-1 text-sm font-medium tabular-nums"
        >{{ elapsed }}</span
      >
    </header>

    <video
      v-show="media === 'ready' && cameraOn && !notice"
      ref="localEl"
      autoplay
      playsinline
      muted
      class="absolute right-4 bottom-[calc(7rem+env(safe-area-inset-bottom))] aspect-[3/4] w-28 -scale-x-100 rounded-lg bg-[var(--night-800)] object-cover shadow-lg md:w-44"
    />

    <div
      v-if="notice !== 'permission'"
      class="absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
    >
      <Button
        variant="secondary"
        size="icon"
        class="size-12 rounded-full"
        :class="{ 'bg-white text-[var(--ink-900)]': !micOn }"
        :disabled="media !== 'ready'"
        :aria-label="micOn ? $t('calls.controls.micOff') : $t('calls.controls.micOn')"
        :aria-pressed="!micOn"
        @click="toggleMic"
      >
        <Mic v-if="micOn" class="size-5" />
        <MicOff v-else class="size-5" />
      </Button>
      <Button
        variant="secondary"
        size="icon"
        class="size-12 rounded-full"
        :class="{ 'bg-white text-[var(--ink-900)]': !cameraOn }"
        :disabled="media !== 'ready'"
        :aria-label="cameraOn ? $t('calls.controls.cameraOff') : $t('calls.controls.cameraOn')"
        :aria-pressed="!cameraOn"
        @click="toggleCamera"
      >
        <Video v-if="cameraOn" class="size-5" />
        <VideoOff v-else class="size-5" />
      </Button>
      <Button
        v-if="blurSupported"
        variant="secondary"
        size="icon"
        class="size-12 rounded-full"
        :class="{ 'bg-white text-[var(--ink-900)]': blurOn }"
        :disabled="media !== 'ready' || !cameraOn || blurBusy"
        :aria-label="blurOn ? $t('calls.controls.blurOff') : $t('calls.controls.blurOn')"
        :aria-pressed="blurOn"
        @click="toggleBlur"
      >
        <Sparkles class="size-5" />
      </Button>
      <Button
        variant="secondary"
        size="icon"
        class="size-12 rounded-full"
        :disabled="!!notice"
        :aria-label="$t('calls.controls.report', { name })"
        @click="report"
      >
        <Flag class="size-5" />
      </Button>
      <Button
        variant="destructive"
        size="icon"
        class="size-14 rounded-full"
        :aria-label="$t('calls.controls.end')"
        @click="hangUp"
      >
        <PhoneOff class="size-6" />
      </Button>
    </div>
  </div>
</template>
