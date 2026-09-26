import { type Lifestyle, PROFILE_LIMITS } from '@repo/core';
import type { Gender, LookingFor, MyProfileFieldsFragment, ProfileMeFragment, UpdateProfileInput } from '~/graphql/graphql';

/** The editable profile (PRO-3, PRO-5, PRO-30..36, PRO-80) as the form holds it. */
export interface ProfileForm {
  firstName: string;
  gender: Gender | null;
  showGender: boolean;
  /** DIS-82 */
  showRecentlyActive: boolean;
  /** DIS-85: paid; only an off → on change needs the entitlement. */
  hideAge: boolean;
  hideDistance: boolean;
  /** DIS-90: paid; only an off → on change needs the entitlement. */
  incognito: boolean;
  bio: string;
  interests: string[];
  jobTitle: string;
  company: string;
  school: string;
  /** Kept as typed; empty clears the height. */
  heightCm: string;
  lookingFor: LookingFor | null;
  /** PRO-80; null = prefer not to say. */
  lifestyle: Lifestyle;
}

/** Text fields that the contact-info rules (PRO-70..74) apply to, with their limits. */
export const PROFILE_TEXT_FIELDS = [
  { key: 'bio', max: PROFILE_LIMITS.bioMax },
  { key: 'jobTitle', max: PROFILE_LIMITS.jobTitleMax },
  { key: 'company', max: PROFILE_LIMITS.companyMax },
  { key: 'school', max: PROFILE_LIMITS.schoolMax },
] as const;

export type ProfileFieldKey = keyof ProfileForm;

export function toForm(me: ProfileMeFragment, profile: MyProfileFieldsFragment): ProfileForm {
  return {
    firstName: me.firstName ?? '',
    gender: me.gender ?? null,
    showGender: profile.showGender,
    showRecentlyActive: profile.showRecentlyActive,
    hideAge: profile.hideAge,
    hideDistance: profile.hideDistance,
    incognito: profile.incognito,
    bio: profile.bio ?? '',
    interests: [...profile.interests],
    jobTitle: profile.jobTitle ?? '',
    company: profile.company ?? '',
    school: profile.school ?? '',
    heightCm: profile.heightCm ? String(profile.heightCm) : '',
    lookingFor: profile.lookingFor ?? null,
    lifestyle: {
      smoking: profile.smoking ?? null,
      drinking: profile.drinking ?? null,
      workout: profile.workout ?? null,
      pets: profile.pets ?? null,
      diet: profile.diet ?? null,
      zodiac: profile.zodiac ?? null,
      religion: profile.religion ?? null,
    },
  };
}

/** `updateProfile` input: every field sent, empty strings clear (PRO-38a). */
export function toProfileInput(form: ProfileForm): UpdateProfileInput {
  const height = form.heightCm.trim();
  return {
    bio: form.bio,
    interests: form.interests,
    jobTitle: form.jobTitle,
    company: form.company,
    school: form.school,
    heightCm: height ? Number(height) : null,
    lookingFor: form.lookingFor,
    ...(form.lifestyle as Pick<UpdateProfileInput, keyof Lifestyle>),
    showGender: form.showGender,
    showRecentlyActive: form.showRecentlyActive,
    hideAge: form.hideAge,
    hideDistance: form.hideDistance,
    incognito: form.incognito,
  };
}

/** Number of characters as the API counts them (code points). */
export function charCount(value: string): number {
  return [...value.trim()].length;
}

/** PRO-3: letters (any script), spaces, `-` and `'`, 1–30 characters after trimming. */
export function isValidFirstName(value: string): boolean {
  const trimmed = value.trim();
  return [...trimmed].length >= 1 && [...trimmed].length <= 30 && /^[\p{L}\p{M}' -]+$/u.test(trimmed);
}
