import type { AudioPlayer } from 'expo-audio';
import { reportError } from '@/core/observability';
import { createStore } from '@/core/store';

type State = {
  /** The bubble whose voice note is loaded; null when nothing plays. */
  activeKey: string | null;
  playing: boolean;
  currentMs: number;
  durationMs: number;
};

const IDLE: State = { activeKey: null, playing: false, currentMs: 0, durationMs: 0 };
const store = createStore<State>(IDLE);
/** The one player of the chat screen, attached by `VoicePlayerHost` (CHA-85: one voice note at a time). */
let player: AudioPlayer | null = null;

/** The bubble whose URL is being resolved, so a second tap meanwhile does not start it twice. */
let resolving: string | null = null;

export function attachVoicePlayer(audio: AudioPlayer | null) {
  player = audio;
  if (!audio) store.replace(IDLE);
}

/** The player's own status, mirrored for the bubbles. */
export function syncVoicePlayer(status: Pick<State, 'playing' | 'currentMs' | 'durationMs'>) {
  store.set(status);
}

/** Back to the start once it ends, so the bubble shows its full length again. */
export function voicePlayerFinished() {
  store.set({ activeKey: null, playing: false, currentMs: 0 });
}

/**
 * Play or pause one bubble's voice note; starting another stops the current one (CHA-85).
 * `resolveUrl` hands a URL that is still signed (NOL-78: refetched after 5 minutes).
 */
async function toggle(key: string, resolveUrl: () => Promise<string | null>) {
  if (!player) return;
  if (key === store.get().activeKey) {
    if (player.playing) player.pause();
    else player.play();
    return;
  }
  if (resolving === key) return;
  resolving = key;
  const url = await resolveUrl().catch((e) => {
    reportError(e, 'chat.voice.url');
    return null;
  });
  if (resolving !== key) return;
  resolving = null;
  if (!url || !player) return;
  player.replace({ uri: url });
  player.play();
  store.set({ activeKey: key, currentMs: 0 });
}

/** The voice note player as a bubble sees it. */
export function useVoicePlayer() {
  return { ...store.use(), toggle };
}
