import { useMutation } from 'villus';
import { MarkMatchSeenDocument } from '~/graphql';

/** MAT-12: closing "It's a match" or opening the match profile marks the match seen; nobody waits for it. */
export function useMarkMatchSeen() {
  const mutation = useMutation(MarkMatchSeenDocument);

  function markSeen(matchId: string) {
    void mutation.execute({ input: { matchId } });
  }

  return { markSeen };
}
