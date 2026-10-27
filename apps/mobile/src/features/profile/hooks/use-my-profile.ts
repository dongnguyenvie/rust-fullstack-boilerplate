import { useQuery } from 'urql';
import { readApiError } from '@/core/graphql';
import { MyProfileDocument } from '@/graphql';
import { useMe } from '@/features/onboarding';
import type { ProfileError } from '../profile-error';

/** `me` basics and the profile fields (PRO-30..36), plus pause state. */
export function useMyProfile() {
  const me = useMe();
  const [{ data, fetching, error }, refetch] = useQuery({
    query: MyProfileDocument,
    requestPolicy: 'cache-and-network',
  });
  return {
    me: me.me,
    profile: data?.myProfile.profile ?? null,
    loading: (fetching && !data) || me.loading,
    error: data && me.me ? null : error ? readApiError<ProfileError>(error) : me.error,
    reload: () => {
      me.reload();
      refetch({ requestPolicy: 'network-only' });
    },
  };
}
