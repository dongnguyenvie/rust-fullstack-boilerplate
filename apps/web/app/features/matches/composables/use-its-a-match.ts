import type { ItsAMatch } from '../matches-types';
import { storeToRefs } from 'pinia';
import { useMatchesStore } from '../matches-store';
import { computed } from 'vue';

/**
 * The "It's a match" queue (MAT-11). The swipe result (second swiper) and the
 * `matchCreated` subscription (first swiper) both push here; the dialog
 * mounted in the app layout shows the head of the queue. `version` ticks on
 * every match change so the match and likes lists refetch (MAT-29).
 */
export function useItsAMatch() {
  const store = useMatchesStore();
  const { itsAMatchQueue: queue, version } = storeToRefs(store);

  function show(match: ItsAMatch) {
    version.value += 1;
    if (store.shownMatchIds.includes(match.matchId)) return;
    store.shownMatchIds.push(match.matchId);
    queue.value = [...queue.value, match];
  }

  function dismiss() {
    queue.value = queue.value.slice(1);
  }

  /** A match ended (MAT-31): drop it from the queue and refresh the lists. */
  function removed(matchId: string) {
    queue.value = queue.value.filter((match) => match.matchId !== matchId);
    version.value += 1;
  }

  function changed() {
    version.value += 1;
  }

  return { current: computed(() => queue.value[0] ?? null), version, show, dismiss, removed, changed };
}
