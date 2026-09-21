import type { MatchFieldsFragment, MatchProfileFieldsFragment } from '~/graphql/graphql';
import type { ProfileCardData } from '~/modules/profile-card/profile-card-types';

export type MatchItem = MatchFieldsFragment;

/** A public profile from the matches API in the shape the shared card renders (PRO-38b). */
export function toCard(profile: MatchProfileFieldsFragment, superLikedYou = false): ProfileCardData {
  return { ...profile, superLikedYou };
}

export function mainPhoto(profile: { photos: { url: string }[] } | null | undefined): string | null {
  return profile?.photos[0]?.url ?? null;
}

/** MAT-26: exact up to 99, then "99+". */
export function likesCountLabel(count: number): string {
  return count > 99 ? '99+' : String(count);
}
