/** Message limits the API enforces and the apps check before sending (chat.md). */
export const MESSAGE_LIMITS = {
  /** CHA-6: characters after trimming. */
  textMax: 1000,
  /** CHA-7. */
  photoMaxBytes: 10 * 1024 * 1024,
  /** CHA-80: the recording length the apps allow; the API adds a tolerance on both ends. */
  voiceMinMs: 1000,
  voiceMaxMs: 60_000,
  /** CHA-81. */
  voiceMaxBytes: 2 * 1024 * 1024,
  /** CHA-83. */
  voiceWaveformSamples: 48,
} as const;
