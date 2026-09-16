import { useState } from 'react';
import { useClient, useQuery, type AnyVariables, type CombinedError, type TypedDocumentNode } from 'urql';
import { readAuthError, type AuthError } from '@/features/auth';
import { sessionStore } from '@/features/session';
import type { Gender, OnboardingMeFieldsFragment, OnboardingStep as ApiStep } from '@/graphql/graphql';
import {
  CompleteOnboardingMutation,
  ConfirmBirthdayMutation,
  OnboardingMeQuery,
  UpdateLocationMutation,
  UpdateOnboardingMutation,
} from './onboarding.graphql';
import type { OnboardingStep } from './steps';

export type { Gender };
export const GENDERS: Gender[] = ['WOMAN', 'MAN', 'NONBINARY'];

export type Result = { ok: true } | { ok: false; error: AuthError };

/** API step → route. `DONE` means every step is saved but `completeOnboarding` was not called. */
const STEP_ROUTES: Record<ApiStep, OnboardingStep> = {
  NAME: 'name',
  BIRTHDAY: 'birthday',
  GENDER: 'gender',
  INTERESTED_IN: 'interested-in',
  PHOTOS: 'photos',
  LOCATION: 'location',
  DONE: 'location',
};

const toError = (error: CombinedError | undefined): AuthError => (error ? readAuthError(error) : { code: 'UNKNOWN' });

/** Keeps the routing snapshot in step with the API: a status other than ONBOARDING sends the member to the tabs. */
export async function syncMemberStatus(me: Pick<OnboardingMeFieldsFragment, 'status'>) {
  const { member } = sessionStore.getState();
  if (member && member.status !== me.status) await sessionStore.updateMember({ member: { ...member, status: me.status } });
}

/** `me` with saved onboarding values and `onboarding.nextStep` (PRO-2). */
export function useOnboardingState() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: OnboardingMeQuery, requestPolicy: 'cache-and-network' });
  const me = data?.me ?? null;
  return {
    loading: fetching && !me,
    error: me ? null : error ? toError(error) : null,
    retry: () => refetch({ requestPolicy: 'network-only' }),
    me,
    completed: me?.onboarding.completed ?? false,
    nextStep: STEP_ROUTES[me?.onboarding.nextStep ?? 'NAME'],
    profile: {
      firstName: me?.firstName ?? null,
      gender: me?.gender ?? null,
      interestedIn: me?.interestedIn ?? [],
      /** Only a confirmed birthday is locked (P1.3). */
      birthday: me?.birthdayConfirmedAt ? (me.birthday ?? null) : null,
    },
  };
}

/** Runs one mutation; `fetching` while in flight, the result as `Result`. */
function useMutationAction<D, V extends AnyVariables, A extends unknown[]>(
  document: TypedDocumentNode<D, V>,
  toVariables: (...args: A) => V,
  onData?: (data: D) => Promise<void> | void,
) {
  const client = useClient();
  const [fetching, setFetching] = useState(false);
  async function run(...args: A): Promise<Result> {
    setFetching(true);
    try {
      const { data, error } = await client.mutation(document, toVariables(...args)).toPromise();
      if (!data) return { ok: false, error: toError(error) };
      await onData?.(data);
      return { ok: true };
    } finally {
      setFetching(false);
    }
  }
  return { run, fetching };
}

export const useSaveFirstName = () => useMutationAction(UpdateOnboardingMutation, (firstName: string) => ({ input: { firstName } }));

export const useSaveGender = () => useMutationAction(UpdateOnboardingMutation, (gender: Gender) => ({ input: { gender } }));

export const useSaveInterestedIn = () =>
  useMutationAction(UpdateOnboardingMutation, (interestedIn: Gender[]) => ({ input: { interestedIn } }));

/** `birthday` is the picked calendar date, `YYYY-MM-DD`. */
export const useConfirmBirthday = () => useMutationAction(ConfirmBirthdayMutation, (birthday: string) => ({ input: { birthday } }));

export const useUpdateLocation = () =>
  useMutationAction(UpdateLocationMutation, (input: { lat: number; lng: number; timeZone: string }) => ({ input }));

/** PRO-9: status becomes ACTIVE; the session snapshot follows so routing moves to the tabs. */
export const useCompleteOnboarding = () =>
  useMutationAction(CompleteOnboardingMutation, () => ({}), (data) => syncMemberStatus(data.completeOnboarding));
