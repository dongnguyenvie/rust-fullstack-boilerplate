/** CHA-85: only one voice note plays at a time, across every open bubble. */
let current: HTMLAudioElement | null = null;

/** Pauses whatever voice note is playing, then marks `audio` as the one playing. */
export function claimPlayback(audio: HTMLAudioElement) {
  if (current && current !== audio) current.pause();
  current = audio;
}

export function releasePlayback(audio: HTMLAudioElement) {
  if (current === audio) current = null;
}
