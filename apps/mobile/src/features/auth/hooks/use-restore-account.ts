import { useClient } from 'urql';
import { RestoreAccountDocument } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import { deviceInput } from '../device-input';
import type { AuthError, AuthResult } from '../errors';
import { useCompleteSignIn } from './use-complete-sign-in';

/** ACC-62, ACC-103: `restoreAccount` with the token from the sign-in error, then signs in. */
export function useRestoreAccount() {
  const client = useClient();
  const { pending, track } = usePending();
  const complete = useCompleteSignIn();
  const restoreAccount = (restoreToken: string): Promise<AuthResult> =>
    track(async () => {
      const { data, error } = await client
        .mutation(RestoreAccountDocument, { input: { restoreToken, device: deviceInput() } })
        .toPromise();
      if (!data) return fail(readApiError<AuthError>(error));
      await complete(data.restoreAccount.session);
      return ok();
    });
  return { restoreAccount, pending };
}
