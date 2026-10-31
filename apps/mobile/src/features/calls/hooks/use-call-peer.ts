import { useProfile } from '@/core/api/__generated__/profiles/profiles';

/** The other member of a call, for the call screen's name and photo (a call carries only their id). */
export function useCallPeer(otherUserId: string | undefined) {
  const q = useProfile(otherUserId ?? '', { query: { enabled: !!otherUserId } });
  return { name: q.data?.profile.firstName ?? '', photo: q.data?.profile.photos?.[0]?.url };
}
