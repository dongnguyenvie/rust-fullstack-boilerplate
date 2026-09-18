import { PhotoModerationStatus, type MyPhotoFragment, type MyProfileFieldsFragment, type ProfileMeFragment } from '~/graphql/graphql';
import type { ProfileCardData } from '~/modules/profile-card/profile-card-types';

/** Age on today's date from a `YYYY-MM-DD` birthday (P1.1, UTC as on the API). */
export function ageFrom(birthday: unknown, today = new Date()): number | null {
  if (typeof birthday !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(birthday);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  let age = today.getUTCFullYear() - year;
  const beforeBirthday = today.getUTCMonth() + 1 < month || (today.getUTCMonth() + 1 === month && today.getUTCDate() < day);
  if (beforeBirthday) age -= 1;
  return age;
}

/**
 * PRO-40: my card as another member sees it — approved photos only, gender
 * only when shown, distance fixed to 1 km. Built from the saved profile, not
 * the unsaved form.
 */
export function myCardPreview(
  me: ProfileMeFragment,
  profile: MyProfileFieldsFragment,
  photos: readonly MyPhotoFragment[],
): ProfileCardData {
  return {
    userId: me.id,
    firstName: me.firstName,
    age: ageFrom(me.birthday),
    distanceKm: 1,
    gender: profile.showGender ? me.gender : null,
    bio: profile.bio,
    interests: profile.interests,
    jobTitle: profile.jobTitle,
    company: profile.company,
    school: profile.school,
    heightCm: profile.heightCm,
    lookingFor: profile.lookingFor,
    photos: photos
      .filter((photo) => photo.moderationStatus === PhotoModerationStatus.APPROVED)
      .sort((a, b) => a.position - b.position)
      .map(({ id, url }) => ({ id, url })),
  };
}
