import type { PublicProfileCardFragment } from '~/graphql/graphql';

/**
 * What the card and the full profile render: the public view of a member
 * (PRO-38b). Discover feeds it from the deck; the profile preview (PRO-40)
 * builds it from the member's own data.
 */
export type ProfileCardData = PublicProfileCardFragment;

/** PRO-11: whole km, rounded up, minimum 1. */
export function distanceLabelKm(distanceKm: number | null | undefined): number | null {
  if (distanceKm === null || distanceKm === undefined) return null;
  return Math.max(1, Math.ceil(distanceKm));
}
