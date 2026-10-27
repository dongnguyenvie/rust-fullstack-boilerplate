import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useOpenMatchChat } from '@/features/chat';
import { celebrationClosed, celebrationPayload } from '../celebrate';
import { findMatch } from '../matches-store';
import { ItsAMatch } from '../components/its-a-match';
import { useMarkMatchSeen } from '../hooks/use-mark-match-seen';
import { routes } from '@/core/navigation/routes';

/** "It's a match" as a full-screen modal (MAT-11); also the push deep link (MAT-13). */
export function ItsAMatchScreen({ matchId }: { matchId: string }) {
  const router = useRouter();
  // Any way out (buttons, Android back) lets the next queued match show, except "Send a message".
  const showNext = useRef(true);
  const openChat = useOpenMatchChat();
  // MAT-12: closing the screen, however it closes, marks the match seen.
  const markSeen = useMarkMatchSeen();
  useEffect(
    () => () => {
      markSeen(matchId);
      celebrationClosed(showNext.current);
    },
    [],
  );

  const leave = () => (router.canGoBack() ? router.back() : router.replace(routes.discover));

  return (
    <ItsAMatch
      matchId={matchId}
      onMessage={() => {
        showNext.current = false;
        leave();
        void openChat(
          matchId,
          celebrationPayload(matchId)?.conversationId ?? findMatch(matchId)?.conversationId,
        );
      }}
      onClose={leave}
    />
  );
}
