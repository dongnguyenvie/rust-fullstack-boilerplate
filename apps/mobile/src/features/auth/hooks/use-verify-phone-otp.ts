import { useClient } from 'urql';
import { VerifyPhoneOtpDocument } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import { fetchCurrentConsent } from '../consent';
import { deviceInput } from '../device-input';
import type { AuthError, AuthResult } from '../errors';
import { useCompleteSignIn } from './use-complete-sign-in';
import { useOpenRestore } from './use-open-restore';

export function useVerifyPhoneOtp() {
  const client = useClient();
  const { pending, track } = usePending();
  const complete = useCompleteSignIn();
  const openRestore = useOpenRestore();
  const verifyPhoneOtp = (challengeId: string, code: string): Promise<AuthResult> =>
    track(async () => {
      const consent = await fetchCurrentConsent(client);
      const { data, error } = await client
        .mutation(VerifyPhoneOtpDocument, { input: { challengeId, code, consent, device: deviceInput() } })
        .toPromise();
      if (!data) {
        const authError = readApiError<AuthError>(error);
        openRestore(authError);
        return fail(authError);
      }
      await complete(data.verifyPhoneOtp.session);
      return ok();
    });
  return { verifyPhoneOtp, pending };
}
