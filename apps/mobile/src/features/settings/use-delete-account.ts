import { useClient } from 'urql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { sessionStore } from '@/core/session';
import { resetAnalytics } from '@/core/observability';
import { DeleteAccountDocument } from '@/graphql';

/** ACC-60, ACC-104: optional reason, then the session is cleared and the root layout opens Welcome. */
export function useDeleteAccount() {
  const client = useClient();
  const { pending, track } = usePending();
  const deleteAccount = (reason: string): Promise<Result> =>
    track(async () => {
      const trimmed = reason.trim();
      const { data, error } = await client
        .mutation(DeleteAccountDocument, { input: trimmed ? { reason: trimmed } : {} })
        .toPromise();
      if (!data) return fail(readApiError(error));
      resetAnalytics();
      await sessionStore.clear();
      return ok();
    });
  return { deleteAccount, pending };
}
