import { ignoreError } from '~/core/analytics/report-error';
import { matchConversation } from '~/core/api/__generated__/member/chats/chats';
import { unseenMatches } from '~/core/api/__generated__/member/matches/matches';
import type { MatchModel } from '~/core/api/__generated__/member/models';
import { useRealtimeEvent } from '~/core/api/realtime';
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

  /** The match model has no conversation: the dialog's "Say hello" needs it, so it is read first. */
  async function show(match: MatchModel) {
    const conversationId = await matchConversation(match.id)
      .then((summary) => summary.conversationId ?? null)
      .catch(ignoreError('without a conversation the dialog links to the match page'));
    itsAMatch.show({
      matchId: match.id,
      conversationId: conversationId ?? null,
      isSuperLike: match.isSuperLike,
      other: toCard(match.other),
    });
  }

  // A swipe made the match, or a block emptied some lists: discover and safety only raise the event.
  onAppEvent('match.found', (match) => itsAMatch.show(match));
  onAppEvent('user.blocked', () => itsAMatch.changed());

  onMounted(async () => {
    try {
      const { matches } = await unseenMatches();
      for (const match of (matches ?? []).slice(0, REPLAY_MAX)) await show(match);
    } catch {
      // The "new" dots in the lists still mark them.
    }
  });

  useRealtimeEvent('match.created', (event) => void show(event.data.match));
  useRealtimeEvent('match.removed', (event) => itsAMatch.removed(event.data.matchId));
}
