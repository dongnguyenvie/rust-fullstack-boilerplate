import type { Gender } from '@repo/core';
import { useClient, type AnyVariables, type TypedDocumentNode } from 'urql';
import { CompleteOnboardingDocument, ConfirmBirthdayDocument, UpdateOnboardingDocument } from '@/graphql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { syncMemberStatus } from '../member-status';

/** The onboarding steps' saves (PRO-3..9); each screen calls its own, `pending` while one is in flight. The location step uses `useUpdateLocation`. */
export function useOnboardingSave() {
  const client = useClient();
  const { pending, track } = usePending();

  const run = <D, V extends AnyVariables>(
    document: TypedDocumentNode<D, V>,
    variables: V,
    onData?: (data: D) => Promise<void>,
  ) =>
    track(async (): Promise<Result> => {
      const { data, error } = await client.mutation(document, variables).toPromise();
      if (!data) return fail(readApiError(error));
      await onData?.(data);
      return ok();
    });

  return {
    saveFirstName: (firstName: string) => run(UpdateOnboardingDocument, { input: { firstName } }),
    saveGender: (gender: Gender) => run(UpdateOnboardingDocument, { input: { gender } }),
    saveInterestedIn: (interestedIn: Gender[]) => run(UpdateOnboardingDocument, { input: { interestedIn } }),
    /** `birthday` is the picked calendar date, `YYYY-MM-DD`. */
    confirmBirthday: (birthday: string) => run(ConfirmBirthdayDocument, { input: { birthday } }),
    /** PRO-9: status becomes ACTIVE; the session snapshot follows so routing moves to the tabs. */
    complete: () =>
      run(CompleteOnboardingDocument, {}, (data) => syncMemberStatus(data.completeOnboarding.me)),
    pending,
  };
}
