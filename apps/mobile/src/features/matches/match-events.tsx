import { useEffect } from 'react';
import { attempt, useRealtimeEvent } from '@/core/api';
import { unseenMatches } from '@/core/api/__generated__/matches/matches';
import { celebrate } from './celebrate';
import { removeMatch } from './matches-store';

/** MAT-12: on app open the client replays "It's a match" for at most this many unseen matches. */
const REPLAY_MAX = 3;

/**
 * Realtime while the app is open (MAT-40, MAT-41): a new match opens "It's a match",
 * an ended one leaves the list. Mounted once under the tabs; renders nothing.
 */
export function MatchEvents() {
  useEffect(() => {
    let live = true;
    void attempt(() => unseenMatches()).then((result) => {
      // The rest keep their "new" dot in the match list; `celebrate` also adds each to the store.
      if (live && result.ok) (result.value.matches ?? []).slice(0, REPLAY_MAX).forEach(celebrate);
    });
    return () => {
      live = false;
    };
  }, []);
  useRealtimeEvent('match.created', (event) => celebrate(event.data.match));
  useRealtimeEvent('match.removed', (event) => removeMatch(event.data.matchId));
  return null;
}
