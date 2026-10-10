import { HOUR_MS } from '../lib/time';

/** MAT-60: a new match expires this long after it was made; MAT-64: one extend adds `extendMs`. */
export const MATCH_WINDOW = {
  durationMs: 48 * HOUR_MS,
  extendMs: 24 * HOUR_MS,
} as const;
