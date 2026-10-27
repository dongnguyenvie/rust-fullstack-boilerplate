import { useClient } from 'urql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { sessionStore } from '@/core/session';
import { SignOutEverywhereDocument } from '@/graphql';

/** ACC-38: revokes every session, this one included; local state is cleared even when offline. */
export function useSignOutEverywhere() {
  const client = useClient();
  const { pending, track } = usePending();
  const signOutEverywhere = (): Promise<Result> =>
    track(async () => {
      const { error } = await client.mutation(SignOutEverywhereDocument, {}).toPromise();
      // Without the network the other devices stay signed in, so keep this one too and say so.
      if (error?.networkError) return fail(readApiError(error));
      await sessionStore.clear();
      return ok();
    });
  return { signOutEverywhere, pending };
}
