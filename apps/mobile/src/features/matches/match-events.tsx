import { useEffect } from 'react';
import { useClient } from 'urql';
import { useSubscriptionEvent } from '@/core/graphql';
import { celebrate } from './celebrate';
import { removeMatch } from './matches-store';
import { MatchCreatedDocument, MatchRemovedDocument, UnseenMatchesDocument } from '@/graphql';

/** MAT-12: on app open the client replays "It's a match" for at most this many unseen matches. */
const REPLAY_MAX = 3;

/**
 * Realtime while the app is open (MAT-40, MAT-41): a new match opens "It's a match",
 * an ended one leaves the list. Mounted once under the tabs; renders nothing.
 */
export function MatchEvents() {
  const client = useClient();
  useEffect(() => {
    let live = true;
    void client
      .query(UnseenMatchesDocument, {}, { requestPolicy: 'network-only' })
      .toPromise()
      .then(({ data }) => {
        // The rest keep their "new" dot in the match list; `celebrate` also adds each to the store.
        if (live) data?.unseenMatches.matches.slice(0, REPLAY_MAX).forEach(celebrate);
      });
    return () => {
      live = false;
    };
  }, [client]);
  useSubscriptionEvent({ query: MatchCreatedDocument }, (data) => {
    celebrate(data.matchCreated.match);
  });
  useSubscriptionEvent({ query: MatchRemovedDocument }, (data) => {
    removeMatch(data.matchRemoved.matchId);
  });
  return null;
}
