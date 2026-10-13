import { closeConversation } from '@/features/chat';
import { removeMatch } from '@/features/matches';
import { createEmitter } from '@/lib/store';

export type BlockedMember = { userId: string; matchId?: string | null; conversationId?: string | null };

const blocked = createEmitter<[userId: string]>();

/**
 * After a block or a report (SAF-3, SAF-10): the member leaves the match list and the
 * conversation list at once, and every listener (the Discover deck) drops them. The
 * server's `matchRemoved` and the likes-you refetch on focus cover the rest.
 */
export function memberBlocked({ userId, matchId = null, conversationId = null }: BlockedMember) {
  if (matchId) removeMatch(matchId);
  if (matchId || conversationId) closeConversation({ matchId, conversationId });
  blocked.emit(userId);
}

export const onMemberBlocked = blocked.on;
