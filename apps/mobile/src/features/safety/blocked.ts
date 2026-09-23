import { closeConversation } from '@/features/chat';
import { removeMatch } from '@/features/matches';

export type BlockedMember = { userId: string; matchId?: string | null; conversationId?: string | null };

const listeners = new Set<(userId: string) => void>();

/**
 * After a block or a report (SAF-3, SAF-10): the member leaves the match list and the
 * conversation list at once, and every listener (the Discover deck) drops them. The
 * server's `matchRemoved` and the likes-you refetch on focus cover the rest.
 */
export function memberBlocked({ userId, matchId = null, conversationId = null }: BlockedMember) {
  if (matchId) removeMatch(matchId);
  if (matchId || conversationId) closeConversation({ matchId, conversationId });
  listeners.forEach((l) => l(userId));
}

export function onMemberBlocked(listener: (userId: string) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
