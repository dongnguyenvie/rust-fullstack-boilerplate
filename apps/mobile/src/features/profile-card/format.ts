import type { TFunction } from 'i18next';
import type { CardProfile } from './types';

/** "Barista at Highlands" / "Barista" / "Highlands". */
export function workLine(t: TFunction, profile: Pick<CardProfile, 'jobTitle' | 'company'>): string | null {
  const { jobTitle, company } = profile;
  if (jobTitle && company) return t('profileCard.jobAt', { job: jobTitle, company });
  return jobTitle ?? company ?? null;
}

/** DIS-114: "In Hà Nội" for a passporting member, else the distance (PRO-11). */
export function locationLabel(
  t: TFunction,
  profile: Pick<CardProfile, 'distanceKm' | 'passportPlace'>,
): { text: string; away: boolean } | null {
  if (profile.passportPlace)
    return { text: t('profileCard.passportIn', { city: profile.passportPlace.name }), away: true };
  const distance = distanceLabel(t, profile.distanceKm);
  return distance ? { text: distance, away: false } : null;
}

/** PRO-11: whole km, at least 1. */
function distanceLabel(t: TFunction, km: number | null | undefined): string | null {
  if (km == null) return null;
  return t('profileCard.distance', { count: Math.max(1, Math.ceil(km)) });
}

/** "Lan, 24" or just the name when the age is unknown. */
export function nameAge(profile: Pick<CardProfile, 'firstName' | 'age'>): string {
  const name = profile.firstName ?? '';
  return profile.age == null ? name : `${name}, ${profile.age}`;
}
