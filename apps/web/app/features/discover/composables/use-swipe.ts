import { ignoreError } from '~/core/analytics/report-error';
import { ErrorCode, type SwipeAction } from '@repo/core';
import { matchConversation } from '~/core/api/__generated__/member/chats/chats';
import { swipe as sendSwipe } from '~/core/api/__generated__/member/swipes/swipes';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { emitAppEvent } from '~/core/events/app-events';
import type { ProfileCardData } from '~/features/profile-card';

/**
 * A swipe on a card outside the deck (Top Picks DIS-124..126, Likes you
 * MAT-25..29): a match opens "It's a match". DIS-27, DIS-26: swiped already
 * or no longer a candidate counts as done; any other failure is returned.
 */
export function useSwipe() {
  async function swipe(card: ProfileCardData, action: SwipeAction): Promise<ApiFailure | null> {
    try {
      const { match } = await sendSwipe({ targetId: card.userId, action });
      if (match) {
        // The swipe result does not carry the conversation; without it the dialog opens the match page.
        const conversationId = await matchConversation(match.matchId)
          .then((summary) => summary.conversationId ?? null)
          .catch(ignoreError('without a conversation the dialog links to the match page'));
        emitAppEvent('match.found', {
          matchId: match.matchId,
          conversationId: conversationId ?? null,
          isSuperLike: match.isSuperLike,
          other: card,
        });
      }
      return null;
    } catch (error) {
      const failure = errorFailure(error);
      if (failure.code === ErrorCode.ALREADY_SWIPED || failure.code === ErrorCode.NOT_FOUND) return null;
      return failure;
    }
  }

  return { swipe };
}
