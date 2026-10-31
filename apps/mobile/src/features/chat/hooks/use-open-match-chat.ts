import { router } from 'expo-router';
import { useCallback } from 'react';
import { attempt } from '@/core/api';
import { matchConversation } from '@/core/api/__generated__/chats/chats';
import { routes } from '@/core/navigation/routes';

/**
 * "Send a message" from a match (MAT-11): opens its conversation. Reading the match's
 * conversation opens it on demand (CHA-1), so a payload without the id fetches
 * `matchConversation(id)`. Falls back to the Chat tab when the match is gone.
 */
export function useOpenMatchChat() {
  return useCallback(async (matchId: string, known?: string | null, how: 'push' | 'replace' = 'push') => {
    let conversationId = known ?? null;
    if (!conversationId) {
      const result = await attempt(() => matchConversation(matchId));
      conversationId = result.ok ? result.value.conversationId : null;
    }
    if (!conversationId) return void router.navigate(routes.chats);
    const target = routes.chat(conversationId);
    if (how === 'replace') router.replace(target);
    else router.push(target);
  }, []);
}
