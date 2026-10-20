import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useOpenMatchChat } from '@/features/chat';
import {
  celebrationClosed,
  celebrationPayload,
  findMatch,
  ItsAMatch,
  useMarkMatchSeen,
} from '@/features/matches';
import { routes } from '@/lib/routes';

/** "It's a match" as a full-screen modal (MAT-11); also the push deep link (MAT-13). */
export default function ItsAMatchScreen() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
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
