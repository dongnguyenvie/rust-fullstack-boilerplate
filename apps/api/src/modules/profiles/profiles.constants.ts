/** Error codes from profile.md that the profiles module raises. Text rules raise `TEXT_CONTACT_INFO` (PRO-74). */
export const PROFILE_ERRORS = {
  invalidInterest: 'INVALID_INTEREST',
  invalidAgeRange: 'INVALID_AGE_RANGE',
  invalidProfileField: 'INVALID_PROFILE_FIELD',
  invalidDistance: 'INVALID_DISTANCE',
  onboardingRequired: 'ONBOARDING_REQUIRED',
  pauseNotAllowed: 'PAUSE_NOT_ALLOWED',
  notFound: 'NOT_FOUND',
  /** DIS-85: hide age / distance without the entitlement. */
  entitlementRequired: 'ENTITLEMENT_REQUIRED',
  /** PRO-142 */
  invalidPrompt: 'INVALID_PROMPT',
  /** PRO-162: an anthem or track call without a connected Spotify account. */
  spotifyNotConnected: 'SPOTIFY_NOT_CONNECTED',
  /** Spotify answered with an error or timed out. */
  spotifyUnavailable: 'SPOTIFY_UNAVAILABLE',
} as const;

export type ProfileErrorCode = (typeof PROFILE_ERRORS)[keyof typeof PROFILE_ERRORS];

/** DIS-81: `recentlyActive` means a request within this window. */
export const RECENTLY_ACTIVE_WINDOW_MS = 24 * 60 * 60 * 1000;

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
