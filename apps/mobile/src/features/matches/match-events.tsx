import { useSubscription } from 'urql';
import { celebrate } from './celebrate';
import { removeMatch } from './matches-store';
import { MatchCreatedSubscription, MatchRemovedSubscription } from './matches.graphql';

/**
 * Realtime while the app is open (MAT-40, MAT-41): a new match opens "It's a match",
 * an ended one leaves the list. Mounted once under the tabs; renders nothing.
 */
export function MatchEvents() {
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
