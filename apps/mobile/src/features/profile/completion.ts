import type { MyProfileFieldsFragment } from '@/graphql';

/** What the completion hint can ask for, most valuable first. */
type CompletionItem = 'photos' | 'bio' | 'interests' | 'lookingFor' | 'work' | 'school' | 'height';

/** PRO-110: 4 usable photos count as done; fewer add nothing. */
const PHOTOS_DONE = 4;

/**
 * Client-side completion score for the profile header (PRO-110): photos weigh most, then
 * bio, interests, looking for, work, school and height. Not stored anywhere.
 */
export function profileCompletion(profile: MyProfileFieldsFragment | null, photoCount: number) {
  const done: Record<CompletionItem, boolean> = {
    photos: photoCount >= PHOTOS_DONE,
    bio: Boolean(profile?.bio),
    interests: (profile?.interests.length ?? 0) > 0,
    lookingFor: Boolean(profile?.lookingFor),
    work: Boolean(profile?.jobTitle || profile?.company),
    school: Boolean(profile?.school),
    height: Boolean(profile?.heightCm),
  };
  const weights: Record<CompletionItem, number> = {
    photos: 30,
    bio: 20,
    interests: 15,
    lookingFor: 10,
    work: 10,
    school: 8,
    height: 7,
  };
  const percent = (Object.keys(done) as CompletionItem[]).reduce(
    (sum, key) => sum + (done[key] ? weights[key] : 0),
    0,
  );
  const next = (Object.keys(weights) as CompletionItem[]).find((key) => !done[key]) ?? null;
  return { percent, next };
}
