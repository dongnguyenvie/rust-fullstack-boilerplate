import { Locale } from '@repo/core';
import { useClient } from 'urql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { ConfirmPhoneChangeDocument, RequestPhoneChangeDocument } from '@/graphql';
import { reloadAccount } from '../reload-account';

/** ACC-157, ACC-158: OTP to the new number, then the code adds (or replaces) the phone identity. */
export function usePhoneChange() {
  const client = useClient();
  const { pending, track } = usePending();

  const request = (
    newPhone: string,
    country: string,
    locale: Locale,
  ): Promise<Result<{ resendAvailableAt: string }>> =>
    track(async () => {
      const { data, error } = await client
        .mutation(RequestPhoneChangeDocument, {
          input: { newPhone, country, locale: locale === Locale.VI ? 'VI' : 'EN' },
        })
        .toPromise();
      return data
        ? ok({ resendAvailableAt: data.requestPhoneChange.request.resendAvailableAt })
        : fail(readApiError(error));
    });

  const confirm = (code: string): Promise<Result> =>
    track(async () => {
      const { data, error } = await client
        .mutation(ConfirmPhoneChangeDocument, { input: { code } })
        .toPromise();
      if (!data) return fail(readApiError(error));
      await reloadAccount(client);
      return ok();
    });

  return { request, confirm, pending };
}
