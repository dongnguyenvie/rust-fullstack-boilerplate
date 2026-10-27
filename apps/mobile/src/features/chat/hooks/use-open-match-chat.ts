import { router } from 'expo-router';
import { useCallback } from 'react';
import { useClient } from 'urql';
import { MatchDocument } from '@/graphql';
import { routes } from '@/core/navigation/routes';

/**
 * "Send a message" from a match (MAT-11): opens its conversation. Reading the match's
 * `conversationId` opens the conversation on demand (CHA-1), so a payload without it
 * fetches `match(id)`. Falls back to the Chat tab when the match is gone.
 */
export function useOpenMatchChat() {
  const client = useClient();
  return useCallback(
    async (matchId: string, known?: string | null, how: 'push' | 'replace' = 'push') => {
      let conversationId = known ?? null;
      if (!conversationId) {
        const { data } = await client
          .query(MatchDocument, { input: { id: matchId } }, { requestPolicy: 'network-only' })
          .toPromise();
        conversationId = data?.match.match.conversationId ?? null;
      }
      if (!conversationId) return void router.navigate(routes.chats);
      const target = routes.chat(conversationId);
      if (how === 'replace') router.replace(target);
      else router.push(target);
    },
    [client],
  );
}
