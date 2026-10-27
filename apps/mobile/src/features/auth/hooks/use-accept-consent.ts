import { useClient } from 'urql';
import { AcceptConsentDocument } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import { sessionStore } from '@/core/session';
import { fetchCurrentConsent } from '../consent';
import type { AuthError, AuthResult } from '../errors';

export function useAcceptConsent() {
  const client = useClient();
  const { pending, track } = usePending();
  const acceptConsent = (): Promise<AuthResult> =>
    track(async () => {
      const { data, error } = await client
        .mutation(AcceptConsentDocument, { input: await fetchCurrentConsent(client) })
        .toPromise();
      if (!data?.acceptConsent.ok) return fail(readApiError<AuthError>(error));
      await sessionStore.updateMember({ needsConsent: false });
      return ok();
    });
  return { acceptConsent, pending };
}
