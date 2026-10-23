import { ErrorCode } from '@repo/core';
import { useMutation } from 'villus';
import { SwipeDocument, type SwipeAction } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { useItsAMatch } from '~/features/matches/composables/use-its-a-match';
import type { ProfileCardData } from '~/features/profile-card/profile-card-types';

/**
 * A swipe on a card outside the deck (Top Picks DIS-124..126, Likes you
 * MAT-25..29): a match opens "It's a match". DIS-27, DIS-26: swiped already
 * or no longer a candidate counts as done; any other failure is returned.
 */
export function useSwipe() {
  const mutation = useMutation(SwipeDocument);
  const itsAMatch = useItsAMatch();

  async function swipe(card: ProfileCardData, action: SwipeAction): Promise<ApiFailure | null> {
    const { data, error } = await mutation.execute({ input: { targetId: card.userId, action } });
    if (data) {
      const match = data.swipe.match;
      if (match) {
        itsAMatch.show({
          matchId: match.matchId,
          conversationId: match.conversationId ?? null,
          isSuperLike: match.isSuperLike,
          other: card,
        });
      }
      return null;
    }
    const failure = operationFailure(error);
    if (failure.code === ErrorCode.ALREADY_SWIPED || failure.code === ErrorCode.NOT_FOUND) return null;
    return failure;
  }

  return { swipe };
}
