import { useMutation, useQuery } from 'villus';
import { PauseProfileDocument, ProfileMeDocument, ResumeProfileDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useSessionStore } from '~/core/session/session-store';
import { computed, ref } from 'vue';

/**
 * Pause / resume (PRO-60..64). The switch flips at once and rolls back on a
 * refusal (`PAUSE_NOT_ALLOWED` for hidden, suspended or banned members).
 */
export function useProfilePause() {
  const paused = ref<boolean | null>(null);
  const failure = ref<ApiFailure | null>(null);

  const query = useQuery({ query: ProfileMeDocument, fetchOnMount: false });
  const pause = useMutation(PauseProfileDocument);
  const resume = useMutation(ResumeProfileDocument);
  const saving = computed(() => pause.isFetching.value || resume.isFetching.value);

  /** A failed load leaves the switch disabled (`paused` stays `null`); the page shows its own load error. */
  async function refresh(): Promise<ApiFailure | null> {
    const { data, error } = await query.execute();
    if (error || !data) return operationFailure(error);
    paused.value = data.myProfile.profile.paused;
    return null;
  }

  async function setPaused(next: boolean): Promise<ApiFailure | null> {
    const previous = paused.value;
    failure.value = null;
    paused.value = next;
    const result = next ? await pause.execute() : await resume.execute();
    if (result.error || !result.data) {
      paused.value = previous;
      failure.value = operationFailure(result.error);
      return failure.value;
    }
    paused.value = next;
    // The session snapshot drives routing; keep its status in step.
    const store = useSessionStore();
    if (store.memberStatus) store.memberStatus = next ? 'PAUSED' : 'ACTIVE';
    return null;
  }

  return { paused, failure, saving, refresh, setPaused };
}
