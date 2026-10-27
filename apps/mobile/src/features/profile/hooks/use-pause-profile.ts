import { useClient } from 'urql';
import { PauseProfileDocument, ResumeProfileDocument } from '@/graphql';
import { fail, ok, readApiError, usePending } from '@/core/graphql';
import type { ProfileError, ProfileResult } from '../profile-error';

/** PRO-60..64: pause hides the member from Discover; matches and chats keep working. */
export function usePauseProfile() {
  const client = useClient();
  const { pending, track } = usePending();
  const setPaused = (paused: boolean): Promise<ProfileResult> =>
    track(async () => {
      const { data, error } = paused
        ? await client.mutation(PauseProfileDocument, {}).toPromise()
        : await client.mutation(ResumeProfileDocument, {}).toPromise();
      return data ? ok() : fail(readApiError<ProfileError>(error));
    });
  return { setPaused, pending };
}
