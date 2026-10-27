import { Locale } from '@repo/core';
import { useClient } from 'urql';
import { fail, ok, readApiError, usePending, type Result } from '@/core/graphql';
import { ConfirmEmailChangeDocument, RequestEmailChangeDocument } from '@/graphql';
import { reloadAccount } from '../reload-account';

/** ACC-47, ACC-101: OTP to the new address, then the code replaces (or adds) the email identity. */
export function useEmailChange() {
  const client = useClient();
  const { pending, track } = usePending();

  const request = (newEmail: string, locale: Locale): Promise<Result<{ resendAvailableAt: string }>> =>
    track(async () => {
      const { data, error } = await client
        .mutation(RequestEmailChangeDocument, {
          input: { newEmail, locale: locale === Locale.VI ? 'VI' : 'EN' },
        })
        .toPromise();
      return data
        ? ok({ resendAvailableAt: data.requestEmailChange.request.resendAvailableAt })
        : fail(readApiError(error));
    });

  const confirm = (code: string): Promise<Result> =>
    track(async () => {
      const { data, error } = await client
        .mutation(ConfirmEmailChangeDocument, { input: { code } })
        .toPromise();
      if (!data) return fail(readApiError(error));
      await reloadAccount(client);
      return ok();
    });

  return { request, confirm, pending };
}
