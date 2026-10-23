import { useQuery, useSubscription } from 'villus';
import {
  MatchCreatedDocument,
  MatchRemovedDocument,
  UnseenMatchesDocument,
  type MatchCreatedSubscription,
  type MatchRemovedSubscription,
} from '~/graphql';
import { onAppEvent } from '~/core/events/app-events';
import { toCard } from '../matches-types';
import { useItsAMatch } from './use-its-a-match';
import { onMounted } from 'vue';

/** MAT-12: on app open, replay "It's a match" for at most this many unseen matches; the rest keep the "new" dot. */
const REPLAY_MAX = 3;

/**
 * Live match events for the whole member app (MAT-40, MAT-41), started once
 * by `MatchesListener` in the app layout. A new match opens the "It's a
 * match" dialog; an ended one drops out of every open list, silently (MAT-31).
 */
export function useMatchEvents() {
  const itsAMatch = useItsAMatch();

  // A swipe made the match, or a block emptied some lists: discover and safety only raise the event.
  onAppEvent('match.found', (match) => itsAMatch.show(match));
  onAppEvent('user.blocked', () => itsAMatch.changed());

  const unseen = useQuery({ query: UnseenMatchesDocument, fetchOnMount: false });
  onMounted(async () => {
    await unseen.execute();
    for (const match of (unseen.data.value?.unseenMatches.matches ?? []).slice(0, REPLAY_MAX)) {
      itsAMatch.show({
        matchId: match.id,
        conversationId: match.conversationId ?? null,
        isSuperLike: match.isSuperLike,
        other: toCard(match.other),
      });
    }
  });

  useSubscription<MatchCreatedSubscription, MatchCreatedSubscription | null>(
    { query: MatchCreatedDocument },
    ({ data }) => {
      const match = data?.matchCreated.match;
      if (match) {
        itsAMatch.show({
          matchId: match.id,
          conversationId: match.conversationId ?? null,
          isSuperLike: match.isSuperLike,
          other: toCard(match.other),
        });
      }
      return data ?? null;
    },
  );

  useSubscription<MatchRemovedSubscription, MatchRemovedSubscription | null>(
    { query: MatchRemovedDocument },
    ({ data }) => {
      const removed = data?.matchRemoved;
      if (removed) itsAMatch.removed(removed.matchId);
      return data ?? null;
    },
  );
}
