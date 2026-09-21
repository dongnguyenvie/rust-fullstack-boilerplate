import type { ProfileCardData } from '~/modules/profile-card/profile-card-types';

/** What the "It's a match" screen shows (MAT-10). */
export interface ItsAMatch {
  matchId: string;
  conversationId: string | null;
  isSuperLike: boolean;
  other: ProfileCardData;
}

/** Matches already shown in this tab, so the swipe result and the realtime event never both open it. */
const shown = new Set<string>();

/**
 * The "It's a match" queue (MAT-11). The swipe result (second swiper) and the
 * `matchCreated` subscription (first swiper) both push here; the dialog
 * mounted in the app layout shows the head of the queue. `version` ticks on
 * every match change so the match and likes lists refetch (MAT-29).
 */
export function useItsAMatch() {
  const queue = useState<ItsAMatch[]>('matches-its-a-match', () => []);
  const version = useState<number>('matches-version', () => 0);

  function show(match: ItsAMatch) {
    version.value += 1;
    if (shown.has(match.matchId)) return;
    shown.add(match.matchId);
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
