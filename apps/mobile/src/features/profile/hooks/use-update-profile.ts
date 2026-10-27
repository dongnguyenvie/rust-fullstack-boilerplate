import { useClient } from 'urql';
import { UpdateProfileDocument } from '@/graphql';
import type { UpdateProfileInput } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import type { ProfileError, ProfileResult } from '../profile-error';

/** Partial save (PRO-38a): send only changed fields; null or '' clears one. */
export function useUpdateProfile() {
  const client = useClient();
  const { pending, track } = usePending();
  const save = (input: UpdateProfileInput): Promise<ProfileResult> =>
    track(async () => {
      const { data, error } = await client.mutation(UpdateProfileDocument, { input }).toPromise();
      return data ? ok() : fail(readApiError<ProfileError>(error));
    });
  return { save, pending };
}
