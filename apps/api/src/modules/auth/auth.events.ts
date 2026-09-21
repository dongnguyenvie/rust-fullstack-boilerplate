/** Sessions ended by the member; modules holding per-device data (push tokens, NTF-9) listen. */
export const AUTH_EVENTS = {
  /** One device signed out or was revoked by its owner. */
  signedOut: 'auth.signedOut',
  /** Sign out everywhere. */
  signedOutEverywhere: 'auth.signedOutEverywhere',
} as const;

export interface SignedOutEvent {
  userId: string;
  deviceId: string;
}

export interface SignedOutEverywhereEvent {
  userId: string;
}
