import { useMemo } from 'react';
import { readApiError } from '@/core/api';
import { useMyProfile as useMyProfileQuery } from '@/core/api/__generated__/profiles/profiles';
import { useMe } from '@/features/onboarding';
import type { ProfileError } from '../profile-error';
import type { ProfileFields } from '../types';

/** `me` basics and the profile fields (PRO-30..36), plus pause state. */
export function useMyProfile() {
  const me = useMe();
  const q = useMyProfileQuery();
  const raw = q.data?.profile;
  const profile = useMemo<ProfileFields | null>(
    () => (raw ? { ...raw, interests: raw.interests ?? [], prompts: raw.prompts ?? [] } : null),
    [raw],
  );
  return {
    me: me.me,
    profile,
    loading: q.isPending || me.loading,
    error: profile && me.me ? null : q.error ? readApiError<ProfileError>(q.error) : me.error,
    reload: () => {
      me.reload();
      void q.refetch();
    },
  };
}
