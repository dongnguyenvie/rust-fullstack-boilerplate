import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from 'expo-audio';
import { useEffect, useSyncExternalStore } from 'react';
import { ignoreError, reportError } from '@/lib/observability';

type State = {
  /** The bubble whose voice note is loaded; null when nothing plays. */
  activeKey: string | null;
  playing: boolean;
  currentMs: number;
  durationMs: number;
};

let state: State = { activeKey: null, playing: false, currentMs: 0, durationMs: 0 };
let player: AudioPlayer | null = null;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The bubble whose URL is being resolved, so a second tap meanwhile does not start it twice. */
let resolving: string | null = null;

/**
 * Play or pause one bubble's voice note; starting another stops the current one (CHA-85).
 * `resolveUrl` hands a URL that is still signed (NOL-78: refetched after 5 minutes).
 */
async function toggle(key: string, resolveUrl: () => Promise<string | null>) {
  if (!player) return;
  if (key === state.activeKey) {
    if (player.playing) player.pause();
    else player.play();
    return;
  }
  if (resolving === key) return;
  resolving = key;
  const url = await resolveUrl().catch((e) => { reportError(e, 'chat.voice.url'); return null; });
  if (resolving !== key) return;
  resolving = null;
  if (!url || !player) return;
  player.replace({ uri: url });
  player.play();
  set({ activeKey: key, currentMs: 0 });
}

/** The voice note player as a bubble sees it. */
export function useVoicePlayer() {
  return { ...useSyncExternalStore(subscribe, () => state), toggle };
}

/**
 * The one player of the chat screen (CHA-85: only one voice note plays at a time). Mounted
 * once by the screen; renders nothing. Leaving the screen releases it.
 */
export function VoicePlayerHost() {
  const audio = useAudioPlayer(null, { updateInterval: 100 });
  const status = useAudioPlayerStatus(audio);

  useEffect(() => {
    player = audio;
    void setAudioModeAsync({ playsInSilentMode: true }).catch((e) => reportError(e, 'chat.voice.audioMode'));
    return () => {
      player = null;
      set({ activeKey: null, playing: false, currentMs: 0, durationMs: 0 });
    };
  }, [audio]);

  useEffect(() => {
    set({ playing: status.playing, currentMs: status.currentTime * 1000, durationMs: status.duration * 1000 });
  }, [status.playing, status.currentTime, status.duration]);

  // Back to the start once it ends, so the bubble shows its full length again.
  useEffect(() => {
    if (!status.didJustFinish) return;
    audio.pause();
    void audio.seekTo(0).catch(ignoreError('player already released'));
    set({ activeKey: null, playing: false, currentMs: 0 });
  }, [status.didJustFinish, audio]);

  return null;
}
