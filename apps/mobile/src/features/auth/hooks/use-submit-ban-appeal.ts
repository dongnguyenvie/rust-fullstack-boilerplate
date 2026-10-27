import { useTranslation } from 'react-i18next';
import { useClient } from 'urql';
import { SubmitBanAppealDocument } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import type { AuthError, AuthResult } from '../errors';

/** MOD-82: appeal with the token from the refused sign-in; no session. */
export function useSubmitBanAppeal() {
  const { i18n } = useTranslation();
  const client = useClient();
  const { pending, track } = usePending();
  const submitBanAppeal = (appealToken: string, message: string): Promise<AuthResult> =>
    track(async () => {
      const locale = i18n.language === 'vi' ? 'vi' : 'en';
      const { data, error } = await client
        .mutation(SubmitBanAppealDocument, { input: { appealToken, message, locale } })
        .toPromise();
      if (!data) return fail(readApiError<AuthError>(error));
      return ok();
    });
  return { submitBanAppeal, pending };
}
