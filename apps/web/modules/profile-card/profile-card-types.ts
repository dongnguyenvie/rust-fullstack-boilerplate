import type { DeckCardFieldsFragment } from '~/graphql/graphql';

/**
 * What the card and the full profile render: the public view of a member
 * (PRO-38b, DIS-13). Discover feeds it from the deck; the profile preview
 * (PRO-40) from `myCardPreview`.
 */
export type ProfileCardData = DeckCardFieldsFragment;

/** PRO-11: whole km, rounded up, minimum 1. */
export function distanceLabelKm(distanceKm: number | null | undefined): number | null {
  if (distanceKm === null || distanceKm === undefined) return null;
  return Math.max(1, Math.ceil(distanceKm));
}

/** DIS-114: a passporting member shows their city instead of a distance. */
export function passportCity(profile: Pick<ProfileCardData, 'passportPlace'>): string | null {
  return profile.passportPlace?.name ?? null;
}
