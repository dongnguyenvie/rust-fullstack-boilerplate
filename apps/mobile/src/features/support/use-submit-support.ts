import { useMutation } from 'urql';
import { readAuthError, type AuthError } from '@/features/auth';
import { getClientInfo } from '@/features/session';
import type { SupportCategory } from '@/graphql/graphql';
import { SubmitSupportRequestMutation } from './support.graphql';

type Result = { ok: true } | { ok: false; error: AuthError };

/** APP-17: sends the ticket with app version, platform and locale; the API adds the member when signed in. */
export function useSubmitSupport() {
  const [{ fetching }, run] = useMutation(SubmitSupportRequestMutation);
  async function submit(input: { category: SupportCategory; message: string; email: string | null; locale: string }): Promise<Result> {
    const { appVersion, platform } = getClientInfo();
    const { data, error } = await run({
      input: {
        category: input.category,
        message: input.message,
        email: input.email,
        locale: input.locale,
        appVersion,
        platform: platform === 'android' ? 'ANDROID' : 'IOS',
      },
    });
    if (!data?.submitSupportRequest) return { ok: false, error: error ? readAuthError(error) : { code: 'UNKNOWN' } };
    return { ok: true };
  }
  return { submit, fetching };
}
