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

/** One item of the full profile after the first photo (PRO-143). */
export type ProfileStreamItem =
  | { kind: 'photo'; index: number; photo: ProfileCardData['photos'][number] }
  | { kind: 'prompt'; prompt: ProfileCardData['prompts'][number] };

/**
 * PRO-143: photo 1, prompt 1, photo 2, prompt 2, photo 3, prompt 3, then the
 * remaining photos; a prompt with no photo left before it simply comes next.
 * The first photo is the hero, so the stream starts at prompt 1.
 */
export function profileStream(profile: Pick<ProfileCardData, 'photos' | 'prompts'>): ProfileStreamItem[] {
  const items: ProfileStreamItem[] = [];
  const paired = profile.prompts.length;
  for (let i = 0; i < paired; i += 1) {
    const photo = profile.photos[i];
    if (photo && i > 0) items.push({ kind: 'photo', index: i, photo });
    items.push({ kind: 'prompt', prompt: profile.prompts[i]! });
  }
  for (let i = Math.max(1, paired); i < profile.photos.length; i += 1) {
    items.push({ kind: 'photo', index: i, photo: profile.photos[i]! });
  }
  return items;
}
