import type { MyProfileFieldsFragment } from '@/graphql/graphql';
import { PHOTOS_MAX } from '@/features/photos';

/** What the completion hint can ask for, most valuable first. */
export type CompletionItem = 'photos' | 'bio' | 'interests' | 'lookingFor' | 'work' | 'school' | 'height';

/**
 * Client-side completion score for the profile header: photos weigh most (3 of 9 slots
 * filled counts as done), each optional field adds the same share. Not stored anywhere.
 */
export function profileCompletion(profile: MyProfileFieldsFragment | null, photoCount: number) {
  const done: Record<CompletionItem, boolean> = {
    photos: photoCount >= Math.min(4, PHOTOS_MAX),
    bio: Boolean(profile?.bio),
    interests: (profile?.interests.length ?? 0) > 0,
    lookingFor: Boolean(profile?.lookingFor),
    work: Boolean(profile?.jobTitle || profile?.company),
    school: Boolean(profile?.school),
    height: Boolean(profile?.heightCm),
  };
  const weights: Record<CompletionItem, number> = { photos: 30, bio: 20, interests: 15, lookingFor: 10, work: 10, school: 8, height: 7 };
  const percent = (Object.keys(done) as CompletionItem[]).reduce((sum, key) => sum + (done[key] ? weights[key] : 0), 0);
  const next = (Object.keys(weights) as CompletionItem[]).find((key) => !done[key]) ?? null;
  return { percent, next };
}
