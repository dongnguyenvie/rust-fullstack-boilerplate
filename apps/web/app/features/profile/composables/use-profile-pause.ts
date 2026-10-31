import { myProfile, pauseProfile, resumeProfile } from '~/core/api/__generated__/member/profiles/profiles';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { useSessionStore } from '~/core/session/session-store';
import { ref } from 'vue';

/**
 * Pause / resume (PRO-60..64). The switch flips at once and rolls back on a
 * refusal (`PAUSE_NOT_ALLOWED` for hidden, suspended or banned members).
 */
export function useProfilePause() {
  const paused = ref<boolean | null>(null);
  const failure = ref<ApiFailure | null>(null);
  const saving = ref(false);

  /** A failed load leaves the switch disabled (`paused` stays `null`); the page shows its own load error. */
  async function refresh(): Promise<ApiFailure | null> {
    try {
      paused.value = (await myProfile()).profile.paused;
      return null;
    } catch (error) {
      return errorFailure(error);
    }
  }

  async function setPaused(next: boolean): Promise<ApiFailure | null> {
    const previous = paused.value;
    failure.value = null;
    paused.value = next;
    saving.value = true;
    try {
      await (next ? pauseProfile() : resumeProfile());
    } catch (error) {
      paused.value = previous;
      failure.value = errorFailure(error);
      return failure.value;
    } finally {
      saving.value = false;
    }
    paused.value = next;
    // The session snapshot drives routing; keep its status in step.
    const store = useSessionStore();
    if (store.memberStatus) store.memberStatus = next ? 'PAUSED' : 'ACTIVE';
    return null;
  }

  return { paused, failure, saving, refresh, setPaused };
}
