import type { LifestyleField } from '@repo/core';
import type { Profile, ProfilePrompt } from '@core/prisma/generated';
import { MyProfile, ProfilePromptAnswer } from '../dtos/profile.dto';

// Row mappers shared by `ProfilesService` (public profile) and `MyProfileService` (own profile).

/** PRO-80: stored as the enum key strings; null = prefer not to say. */
type LifestyleOutput = Pick<MyProfile, LifestyleField>;

export function toLifestyle(profile: Profile | null | undefined): LifestyleOutput {
  return {
    smoking: (profile?.smoking as LifestyleOutput['smoking']) ?? null,
    drinking: (profile?.drinking as LifestyleOutput['drinking']) ?? null,
    workout: (profile?.workout as LifestyleOutput['workout']) ?? null,
    pets: (profile?.pets as LifestyleOutput['pets']) ?? null,
    diet: (profile?.diet as LifestyleOutput['diet']) ?? null,
    zodiac: (profile?.zodiac as LifestyleOutput['zodiac']) ?? null,
    religion: (profile?.religion as LifestyleOutput['religion']) ?? null,
  };
}

export function toPromptAnswer(row: ProfilePrompt): ProfilePromptAnswer {
  return { key: row.promptKey, answer: row.answer };
}
