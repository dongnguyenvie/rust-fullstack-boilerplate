import type { Gender } from '@repo/core';
import { useQueryClient } from '@tanstack/react-query';
import { attempt, ok, usePending, type MeOutputBody, type Result } from '@/core/api';
import {
  completeOnboarding,
  confirmBirthday as confirmBirthdayRequest,
  getMeQueryKey,
  updateOnboarding,
} from '@/core/api/__generated__/users/users';
import { syncMemberStatus } from '../member-status';

/** The onboarding steps' saves (PRO-3..9); each screen calls its own, `pending` while one is in flight. The location step uses `useUpdateLocation`. */
export function useOnboardingSave() {
  const queryClient = useQueryClient();
  const { pending, track } = usePending();

  const run = (work: () => Promise<MeOutputBody>, onSaved?: (body: MeOutputBody) => Promise<void>) =>
    track(async (): Promise<Result> => {
      const result = await attempt(work);
      if (!result.ok) return result;
      queryClient.setQueryData(getMeQueryKey(), result.value);
      await onSaved?.(result.value);
      return ok();
    });

  return {
    saveFirstName: (firstName: string) => run(() => updateOnboarding({ firstName })),
    saveGender: (gender: Gender) => run(() => updateOnboarding({ gender })),
    saveInterestedIn: (interestedIn: Gender[]) => run(() => updateOnboarding({ interestedIn })),
    /** `birthday` is the picked calendar date, `YYYY-MM-DD`. */
    confirmBirthday: (birthday: string) => run(() => confirmBirthdayRequest({ birthday })),
    /** PRO-9: status becomes ACTIVE; the session snapshot follows so routing moves to the tabs. */
    complete: () =>
      run(
        () => completeOnboarding(),
        (body) => syncMemberStatus(body.me),
      ),
    pending,
  };
}
