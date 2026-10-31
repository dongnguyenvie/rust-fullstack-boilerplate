import type { Gender, OnboardingStep } from '@repo/core';
import { useMemo } from 'react';
import { readApiError } from '@/core/api';
import { useMe as useMeQuery } from '@/core/api/__generated__/users/users';

/** The one `me` query (ENG-230): onboarding, profile and settings all read the member through it. */
export function useMe() {
  const query = useMeQuery({ query: { staleTime: 0 } });
  const account = query.data?.me;
  // The API sends enums as plain strings; the app reads them as its shared enums.
  const me = useMemo(
    () =>
      account
        ? {
            ...account,
            gender: account.gender as Gender | null,
            interestedIn: account.interestedIn as Gender[] | null,
            onboarding: { ...account.onboarding, nextStep: account.onboarding.nextStep as OnboardingStep },
          }
        : null,
    [account],
  );
  return {
    me,
    loading: query.isPending,
    error: me ? null : query.error ? readApiError(query.error) : null,
    reload: () => query.refetch(),
  };
}
