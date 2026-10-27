import {
  AudioQuality,
  getRecordingPermissionsAsync,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import { MESSAGE_LIMITS } from '@repo/core';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ignoreError, reportError } from '@/core/observability';

/** A finished recording, ready to upload (CHA-80..83). */
export type RecordedVoice = { uri: string; durationMs: number; waveform: number[] };

// CHA-80: the recorder stops by itself at `voiceMaxMs`; shorter than `voiceMinMs` is dropped with a "hold to record" hint.
// CHA-83: at most `voiceWaveformSamples` samples, 0–100.
const TICK_MS = 100;
/** Metering is in dBFS (about -160..0); anything quieter than this draws as silence. */
const FLOOR_DB = -50;

/** CHA-81: AAC in MP4 (.m4a), mono, 64 kbit/s, with metering for the waveform. */
const VOICE_OPTIONS: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  isMeteringEnabled: true,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: { mimeType: 'audio/mp4', bitsPerSecond: 64000 },
};

function level(db: number): number {
  return Math.round(Math.min(1, Math.max(0, (db - FLOOR_DB) / -FLOOR_DB)) * 100);
}

/** Loudest value per bucket, so short peaks survive the reduction to 48 bars. */
function downsample(levels: number[]): number[] {
  if (levels.length <= MESSAGE_LIMITS.voiceWaveformSamples) return levels;
  return Array.from({ length: MESSAGE_LIMITS.voiceWaveformSamples }, (_, i) => {
    const from = Math.floor((i * levels.length) / MESSAGE_LIMITS.voiceWaveformSamples);
    const to = Math.max(
      from + 1,
      Math.floor(((i + 1) * levels.length) / MESSAGE_LIMITS.voiceWaveformSamples),
    );
    return Math.max(...levels.slice(from, to));
  });
}

type Phase = 'idle' | 'starting' | 'recording' | 'stopping';

/**
 * Press-and-hold voice recording (CHA-85). `start` on press asks for the microphone the
 * first time (that press only asks); `finish('send')` on release hands a 1–60 s recording to
 * `onDone`, `finish('cancel')` throws it away. Errors are chat error codes for the toast.
 */
export function useVoiceRecorder({
  onDone,
  onError,
}: {
  onDone: (voice: RecordedVoice) => void;
  onError: (code: string) => void;
}) {
  const recorder = useAudioRecorder(VOICE_OPTIONS);
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const phase = useRef<Phase>('idle');
  /** Released (send) or cancelled while the recorder was still starting. */
  const releasedEarly = useRef<'send' | 'cancel' | null>(null);
  const levels = useRef<number[]>([]);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const callbacks = useRef({ onDone, onError });
  callbacks.current = { onDone, onError };

  const clearTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const finish = useCallback(
    async (how: 'send' | 'cancel') => {
      if (phase.current === 'starting') {
        releasedEarly.current = how;
        return;
      }
      if (phase.current !== 'recording') return;
      phase.current = 'stopping';
      clearTimer();
      let durationMs = Date.now() - startedAt.current;
      try {
        durationMs = recorder.getStatus().durationMillis || durationMs;
        await recorder.stop();
      } catch {
        // The recorder was already released (screen left mid-recording): drop the take.
        how = 'cancel';
      }
      setRecording(false);
      setElapsedMs(0);
      void setAudioModeAsync({ allowsRecording: false }).catch((e) => reportError(e, 'chat.voice.audioMode'));
      phase.current = 'idle';
      const uri = recorder.uri;
      if (how === 'cancel' || !uri) return;
      if (durationMs < MESSAGE_LIMITS.voiceMinMs) return callbacks.current.onError('VOICE_TOO_SHORT');
      callbacks.current.onDone({
        uri,
        durationMs: Math.min(durationMs, MESSAGE_LIMITS.voiceMaxMs),
        waveform: downsample(levels.current),
      });
    },
    [recorder],
  );

  const tick = useCallback(() => {
    if (phase.current !== 'recording') return;
    const status = recorder.getStatus();
    if (typeof status.metering === 'number') levels.current.push(level(status.metering));
    const elapsed = status.durationMillis || Date.now() - startedAt.current;
    setElapsedMs(elapsed);
    if (elapsed >= MESSAGE_LIMITS.voiceMaxMs) void finish('send');
  }, [recorder, finish]);

  const start = useCallback(async () => {
    if (phase.current !== 'idle') return;
    phase.current = 'starting';
    releasedEarly.current = null;
    try {
      const permission = await getRecordingPermissionsAsync();
      if (!permission.granted) {
        phase.current = 'idle';
        if (!permission.canAskAgain) return callbacks.current.onError('MIC_DENIED');
        // CHA-85: the first press only asks; the next one records.
        const asked = await requestRecordingPermissionsAsync();
        if (!asked.granted) callbacks.current.onError('MIC_DENIED');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (releasedEarly.current) {
        phase.current = 'idle';
        void setAudioModeAsync({ allowsRecording: false }).catch((e) =>
          reportError(e, 'chat.voice.audioMode'),
        );
        if (releasedEarly.current === 'send') callbacks.current.onError('VOICE_TOO_SHORT');
        return;
      }
      recorder.record();
      levels.current = [];
      startedAt.current = Date.now();
      phase.current = 'recording';
      setRecording(true);
      setElapsedMs(0);
      timer.current = setInterval(tick, TICK_MS);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
        ignoreError('no haptics on this device'),
      );
    } catch (e) {
      reportError(e, 'chat.voice.record');
      phase.current = 'idle';
      callbacks.current.onError('RECORD_FAILED');
    }
  }, [recorder, tick]);

  // Leaving the screen mid-recording throws the recording away.
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(
    () => () => {
      clearTimer();
      void finishRef.current('cancel');
    },
    [],
  );

  return { recording, elapsedMs, start, finish };
}
