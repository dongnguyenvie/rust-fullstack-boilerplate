import { useTranslation } from 'react-i18next';
import { useClient } from 'urql';
import { RequestPhoneOtpDocument } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import type { AuthError, AuthResult } from '../errors';

/** ACC-152: `phone` is what the member typed, `country` the picked ISO code; `e164` is the number the API normalised. */
export function useRequestPhoneOtp() {
  const { i18n } = useTranslation();
  const client = useClient();
  const { pending, track } = usePending();
  const requestPhoneOtp = (
    phone: string,
    country: string,
  ): Promise<AuthResult<{ challengeId: string; resendAvailableAt: string; e164: string }>> =>
    track(async () => {
      const locale = i18n.language === 'vi' ? 'vi' : 'en';
      const { data, error } = await client
        .mutation(RequestPhoneOtpDocument, { input: { phone, country, locale } })
        .toPromise();
      if (!data) return fail(readApiError<AuthError>(error));
      return ok({ ...data.requestPhoneOtp.challenge, e164: data.requestPhoneOtp.phone });
    });
  return { requestPhoneOtp, pending };
}
