import { useClient } from 'urql';
import { VerifyEmailOtpDocument } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import { fetchCurrentConsent } from '../consent';
import { deviceInput } from '../device-input';
import type { AuthError, AuthResult } from '../errors';
import { useCompleteSignIn } from './use-complete-sign-in';
import { useOpenRestore } from './use-open-restore';

export function useVerifyEmailOtp() {
  const client = useClient();
  const { pending, track } = usePending();
  const complete = useCompleteSignIn();
  const openRestore = useOpenRestore();
  const verifyEmailOtp = (challengeId: string, code: string): Promise<AuthResult> =>
    track(async () => {
      // Consent is always sent: the code is burned before the API knows the account is new (ACC-25).
      const consent = await fetchCurrentConsent(client);
      const { data, error } = await client
        .mutation(VerifyEmailOtpDocument, { input: { challengeId, code, consent, device: deviceInput() } })
        .toPromise();
      if (!data) {
        const authError = readApiError<AuthError>(error);
        openRestore(authError);
        return fail(authError);
      }
      await complete(data.verifyEmailOtp.session);
      return ok();
    });
  return { verifyEmailOtp, pending };
}
