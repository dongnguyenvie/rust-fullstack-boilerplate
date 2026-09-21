import { useEffect } from 'react';
import { useClient, useSubscription } from 'urql';
import { celebrate } from './celebrate';
import { removeMatch } from './matches-store';
import { MatchCreatedSubscription, MatchRemovedSubscription, UnseenMatchesQuery } from './matches.graphql';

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
      .query(UnseenMatchesQuery, {}, { requestPolicy: 'network-only' })
      .toPromise()
      .then(({ data }) => {
        // The rest keep their "new" dot in the match list; `celebrate` also adds each to the store.
        if (live) data?.unseenMatches.slice(0, REPLAY_MAX).forEach(celebrate);
      });
    return () => {
      live = false;
    };
  }, [client]);
  useSubscription({ query: MatchCreatedSubscription }, (_prev, data) => {
    celebrate(data.matchCreated);
    return data;
  });
  useSubscription({ query: MatchRemovedSubscription }, (_prev, data) => {
    removeMatch(data.matchRemoved.matchId);
    return data;
  });
  return null;
}
