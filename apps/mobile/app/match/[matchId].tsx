import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { celebrationClosed, ItsAMatch } from '@/features/matches';

/** "It's a match" as a full-screen modal (MAT-11); also the push deep link (MAT-13). */
export default function ItsAMatchScreen() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  // Any way out (buttons, Android back) lets the next queued match show, except "Send a message".
  const showNext = useRef(true);
  useEffect(() => () => celebrationClosed(showNext.current), []);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/discover'));

  return (
    <ItsAMatch
      matchId={matchId}
      // Conversations arrive with chats (M3); until then the Chat tab stands in.
      onMessage={() => {
        showNext.current = false;
        leave();
        router.navigate('/chat');
      }}
      onClose={leave}
    />
  );
}
