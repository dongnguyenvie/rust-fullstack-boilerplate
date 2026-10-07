import { DAY_MS } from '@repo/core';

/** DIS-81: `recentlyActive` means a request within this window. */
export const RECENTLY_ACTIVE_WINDOW_MS = DAY_MS;

/**
 * PRO-131: the verified badge is valid while the current main photo is one of
 * the photos checked at verification. Evaluated when a card is built.
 */
export function isBadgeValid(
  profile: { verifiedAt: Date | null; verifiedPhotoIds: string[] } | null | undefined,
  mainPhotoId: string | null | undefined,
): boolean {
  return !!profile?.verifiedAt && !!mainPhotoId && profile.verifiedPhotoIds.includes(mainPhotoId);
}

/** PRO-160..163: Spotify connection. */
export const SPOTIFY_RULES = {
  /** OAuth `state` and code verifier lifetime in Redis. */
  stateTtlS: 10 * 60,
  topArtistsStored: 10,
  topArtistsShown: 6,
  topTracks: 20,
  searchLimit: 20,
  /** The daily job re-reads top artists older than this. */
  refreshAfterDays: 7,
  /** Refresh the access token this long before it expires. */
  tokenSkewMs: 60 * 1000,
} as const;
