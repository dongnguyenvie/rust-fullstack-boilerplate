import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useEffect } from 'react';
import { ignoreError, reportError } from '@/core/observability';
import { attachVoicePlayer, syncVoicePlayer, voicePlayerFinished } from './voice-player-store';

/**
 * The one player of the chat screen (CHA-85: only one voice note plays at a time). Mounted
 * once by the screen; renders nothing. Leaving the screen releases it.
 */
export function VoicePlayerHost() {
  const audio = useAudioPlayer(null, { updateInterval: 100 });
  const status = useAudioPlayerStatus(audio);

  useEffect(() => {
    attachVoicePlayer(audio);
    void setAudioModeAsync({ playsInSilentMode: true }).catch((e) => reportError(e, 'chat.voice.audioMode'));
    return () => attachVoicePlayer(null);
  }, [audio]);

  useEffect(() => {
    syncVoicePlayer({
      playing: status.playing,
      currentMs: status.currentTime * 1000,
      durationMs: status.duration * 1000,
    });
  }, [status.playing, status.currentTime, status.duration]);

  useEffect(() => {
    if (!status.didJustFinish) return;
    audio.pause();
    void audio.seekTo(0).catch(ignoreError('player already released'));
    voicePlayerFinished();
  }, [status.didJustFinish, audio]);

  return null;
}
