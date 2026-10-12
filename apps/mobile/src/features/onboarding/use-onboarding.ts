import { useState } from 'react';
import { useClient, useQuery, type AnyVariables, type CombinedError, type TypedDocumentNode } from 'urql';
import { Gender, OnboardingStep } from '@repo/core';
import { fail, ok, readApiError, type ApiError, type Result } from '@/lib/graphql';
import { sessionStore } from '@/features/session';
import {
  CompleteOnboardingDocument,
  ConfirmBirthdayDocument,
  MeDocument,
  UpdateLocationDocument,
  UpdateOnboardingDocument,
} from '@/graphql';
import type { MeFieldsFragment } from '@/graphql';
import { resumeStep } from './steps';

export const GENDERS: Gender[] = [Gender.WOMAN, Gender.MAN, Gender.NONBINARY];

const toError = (error: CombinedError | undefined) => readApiError<ApiError>(error);

/** Keeps the routing snapshot in step with the API: a status other than ONBOARDING sends the member to the tabs. */
export async function syncMemberStatus(me: Pick<MeFieldsFragment, 'status'>) {
  const { member } = sessionStore.getState();
  if (member && member.status !== me.status) await sessionStore.updateMember({ member: { ...member, status: me.status } });
}

/** The one `me` document (ENG-230): onboarding, profile and settings all read the member through it. */
export function useMe() {
  const [{ data, fetching, error }, refetch] = useQuery({ query: MeDocument, requestPolicy: 'cache-and-network' });
  return { me: data?.me.me ?? null, fetching, error, refetch };
}

/** `me` with saved onboarding values and `onboarding.nextStep` (PRO-2). */
export function useOnboardingState() {
  const { me, fetching, error, refetch } = useMe();
  return {
    loading: fetching && !me,
    error: me ? null : error ? toError(error) : null,
    retry: () => refetch({ requestPolicy: 'network-only' }),
    me,
    completed: me?.onboarding.completed ?? false,
    nextStep: resumeStep(me?.onboarding.nextStep ?? OnboardingStep.NAME),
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
      if (!data) return fail(toError(error));
      await onData?.(data);
      return ok();
    } finally {
      setFetching(false);
    }
  }
  return { run, fetching };
}

export const useSaveFirstName = () => useMutationAction(UpdateOnboardingDocument, (firstName: string) => ({ input: { firstName } }));

export const useSaveGender = () => useMutationAction(UpdateOnboardingDocument, (gender: Gender) => ({ input: { gender } }));

export const useSaveInterestedIn = () =>
  useMutationAction(UpdateOnboardingDocument, (interestedIn: Gender[]) => ({ input: { interestedIn } }));

/** `birthday` is the picked calendar date, `YYYY-MM-DD`. */
export const useConfirmBirthday = () => useMutationAction(ConfirmBirthdayDocument, (birthday: string) => ({ input: { birthday } }));

export const useUpdateLocation = () =>
  useMutationAction(UpdateLocationDocument, (input: { lat: number; lng: number; timeZone: string }) => ({ input }));

/** PRO-9: status becomes ACTIVE; the session snapshot follows so routing moves to the tabs. */
export const useCompleteOnboarding = () =>
  useMutationAction(CompleteOnboardingDocument, () => ({}), (data) => syncMemberStatus(data.completeOnboarding.me));
