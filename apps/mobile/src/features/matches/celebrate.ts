import { router } from 'expo-router';
import type { PublicProfileFieldsFragment } from '@/graphql';
import { addMatch } from './matches-store';
import { routes } from '@/core/navigation/routes';

/** What "It's a match" needs (MAT-10); `Match` and `SwipeResult.match` both fit. */
export type Celebration = {
  id: string;
  createdAt: string;
  isSuperLike: boolean;
  isNew?: boolean;
  /** MAT-60: null = never expires; a swipe payload carries it too. */
  expiresAt: string | null;
  canExtend?: boolean;
  other: PublicProfileFieldsFragment;
  /** For "Send a message" (MAT-11); fetched with `match(id)` when the payload lacks it. */
  conversationId?: string | null;
};

const payloads = new Map<string, Celebration>();
const celebrated = new Set<string>();
const queue: string[] = [];
let showing: string | null = null;

function open(matchId: string) {
  showing = matchId;
  router.push(routes.matchCelebration(matchId));
}

/**
 * Show "It's a match" for a new match (MAT-11): right after my like, or from
 * `matchCreated` while the app is open. One screen at a time; the rest wait their turn.
 */
export function celebrate(match: Celebration) {
  addMatch(match);
  if (celebrated.has(match.id)) return;
  celebrated.add(match.id);
  payloads.set(match.id, match);
  if (showing) queue.push(match.id);
  else open(match.id);
}

/** The payload a celebration was opened with; a deep link (MAT-13) has none and fetches. */
export function celebrationPayload(matchId: string): Celebration | undefined {
  return payloads.get(matchId);
}

/**
 * The screen closed. `next` shows the next queued match; "Send a message" passes false
 * and the rest stay in the match list.
 */
export function celebrationClosed(next: boolean) {
  showing = null;
  if (!next) return void (queue.length = 0);
  const id = queue.shift();
  if (id) setTimeout(() => open(id), 400);
}
