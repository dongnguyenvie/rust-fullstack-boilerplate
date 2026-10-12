import { useMutation, useQuery } from 'villus';
import { PauseProfileDocument, ProfileEditorDocument, ResumeProfileDocument } from '~/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';
import { useSessionStore } from '~/modules/session/session-store';

/**
 * Pause / resume (PRO-60..64). The switch flips at once and rolls back on a
 * refusal (`PAUSE_NOT_ALLOWED` for hidden, suspended or banned members).
 */
export function useProfilePause() {
  const paused = ref<boolean | null>(null);
  const errorCode = ref<string | null>(null);

  const query = useQuery({ query: ProfileEditorDocument, fetchOnMount: false });
  const pause = useMutation(PauseProfileDocument);
  const resume = useMutation(ResumeProfileDocument);
  const saving = computed(() => pause.isFetching.value || resume.isFetching.value);

  async function load(): Promise<boolean> {
    const { data } = await query.execute({ cachePolicy: 'network-only' });
    if (!data) return false;
    paused.value = data.myProfile.profile.paused;
    return true;
  }

  async function setPaused(next: boolean): Promise<boolean> {
    const previous = paused.value;
    errorCode.value = null;
    paused.value = next;
    const result = next ? await pause.execute() : await resume.execute();
    if (result.error || !result.data) {
      paused.value = previous;
      errorCode.value = operationFailure(result.error!).code;
      return false;
    }
    paused.value = next;
    // The session snapshot drives routing; keep its status in step.
    const store = useSessionStore();
    if (store.memberStatus) store.memberStatus = next ? 'PAUSED' : 'ACTIVE';
    return true;
  }

  return { paused, errorCode, saving, load, setPaused };
}
