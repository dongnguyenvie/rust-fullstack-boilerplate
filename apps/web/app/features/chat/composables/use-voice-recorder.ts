import { MESSAGE_LIMITS } from '@repo/core';
import { ignoreError } from '~/core/analytics/report-error';
import type { VoiceNote } from '../chat-types';
import { onBeforeUnmount, ref } from 'vue';
import { setInterval } from '#imports';

/** How often the analyser is read while recording. */
const METER_INTERVAL_MS = 100;

/** Why a recording did not start or was not kept. */
export type VoiceRecorderError = 'unsupported' | 'permission' | 'tooShort';

/** CHA-81: `audio/mp4` where the browser records it (Safari, recent Chrome), else WebM (Opus). */
function pickMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const type of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return null;
}

/** The base type the API accepts, without `;codecs=…`. */
function baseType(mimeType: string): string {
  return mimeType.split(';')[0]!.trim();
}

/** CHA-83: at most 48 values 0–100, the loudest of each slice, scaled so the peak is full height. */
function toWaveform(levels: number[]): number[] {
  if (!levels.length) return [];
  const count = Math.min(MESSAGE_LIMITS.voiceWaveformSamples, levels.length);
  const buckets: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const start = Math.floor((index * levels.length) / count);
    const end = Math.max(start + 1, Math.floor(((index + 1) * levels.length) / count));
    buckets.push(Math.max(...levels.slice(start, end)));
  }
  const peak = Math.max(...buckets);
  return buckets.map((value) => (peak > 0 ? Math.round(Math.min(100, (value / peak) * 100)) : 0));
}

/**
 * Web voice notes (CHA-80..85): `start` asks for the microphone on the first
 * press, records with `MediaRecorder` and meters loudness with an
 * `AnalyserNode`. `finish` resolves to the note (or `null` when it was under
 * 1 s); it is also called by itself at 60 s, handing the note to `onAutoStop`.
 * The microphone is released after every recording.
 */
export function useVoiceRecorder(options: { onAutoStop: (note: VoiceNote | null) => void }) {
  const recording = ref(false);
  const elapsedMs = ref(0);

  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let audioContext: AudioContext | null = null;
  let chunks: Blob[] = [];
  let levels: number[] = [];
  let startedAt = 0;
  let meterTimer: ReturnType<typeof setInterval> | null = null;
  let stopTimer: ReturnType<typeof setTimeout> | null = null;
  /** Waiting on the microphone permission: a second click does nothing. */
  let starting = false;
  let disposed = false;

  function release() {
    if (meterTimer) clearInterval(meterTimer);
    if (stopTimer) clearTimeout(stopTimer);
    meterTimer = null;
    stopTimer = null;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    void audioContext?.close().catch(ignoreError('the context may already be closed'));
    audioContext = null;
    recorder = null;
    recording.value = false;
  }

  /** Resolves to an error when the browser cannot record or the microphone was refused. */
  async function start(): Promise<VoiceRecorderError | null> {
    if (recording.value || starting) return null;
    const mimeType = pickMimeType();
    if (!mimeType || !navigator.mediaDevices?.getUserMedia) return 'unsupported';
    starting = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true },
      });
    } catch {
      // Refused, or no microphone: the composer says how to allow it.
      return 'permission';
    } finally {
      starting = false;
    }
    if (disposed) {
      release();
      return null;
    }
    chunks = [];
    levels = [];
    try {
      recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64_000 });
    } catch {
      // This browser cannot record the picked type after all.
      release();
      return 'unsupported';
    }
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };

    // Metering is best-effort: without it the note goes with a flat waveform.
    try {
      audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 1024;
      audioContext.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      meterTimer = setInterval(() => {
        analyser.getByteTimeDomainData(samples);
        let peak = 0;
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128));
        levels.push(peak / 128);
        elapsedMs.value = Date.now() - startedAt;
      }, METER_INTERVAL_MS);
    } catch {
      // No Web Audio here: record with a flat waveform.
      meterTimer = setInterval(() => (elapsedMs.value = Date.now() - startedAt), METER_INTERVAL_MS);
    }

    recorder.start();
    startedAt = Date.now();
    elapsedMs.value = 0;
    recording.value = true;
    stopTimer = setTimeout(() => void finish().then(options.onAutoStop), MESSAGE_LIMITS.voiceMaxMs);
    return null;
  }

  /** Stops and keeps the recording; `null` when it was under 1 s (CHA-80) or failed. */
  function finish(): Promise<VoiceNote | null> {
    const active = recorder;
    if (!active || !recording.value) return Promise.resolve(null);
    const durationMs = Math.min(Date.now() - startedAt, MESSAGE_LIMITS.voiceMaxMs);
    const waveform = toWaveform(levels);
    const contentType = baseType(active.mimeType || pickMimeType() || 'audio/webm');
    return new Promise((resolve) => {
      active.onstop = () => {
        const blob = new Blob(chunks, { type: contentType });
        chunks = [];
        resolve(
          durationMs < MESSAGE_LIMITS.voiceMinMs || !blob.size
            ? null
            : { blob, contentType, durationMs, waveform },
        );
      };
      active.stop();
      release();
    });
  }

  /** Stops and throws the recording away. */
  function cancel() {
    if (!recorder) return;
    recorder.ondataavailable = null;
    recorder.onstop = null;
    if (recorder.state !== 'inactive') recorder.stop();
    chunks = [];
    release();
  }

  onBeforeUnmount(() => {
    disposed = true;
    cancel();
  });

  return { recording, elapsedMs, start, finish, cancel };
}
