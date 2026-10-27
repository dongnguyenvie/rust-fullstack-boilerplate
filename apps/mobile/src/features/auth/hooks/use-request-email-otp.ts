import { useTranslation } from 'react-i18next';
import { useClient } from 'urql';
import { RequestEmailOtpDocument } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import type { AuthError, AuthResult } from '../errors';

export function useRequestEmailOtp() {
  const { i18n } = useTranslation();
  const client = useClient();
  const { pending, track } = usePending();
  const requestEmailOtp = (
    email: string,
  ): Promise<AuthResult<{ challengeId: string; resendAvailableAt: string }>> =>
    track(async () => {
      const locale = i18n.language === 'vi' ? 'vi' : 'en';
      const { data, error } = await client
        .mutation(RequestEmailOtpDocument, { input: { email, locale } })
        .toPromise();
      if (!data) return fail(readApiError<AuthError>(error));
      return ok(data.requestEmailOtp.challenge);
    });
  return { requestEmailOtp, pending };
}
