import type { DeckCard, LikePreview, TopPicksPage } from '~/core/api/__generated__/member/models';
import type { ProfileCardData } from '~/features/profile-card';

/** A deck card from the API as the shared profile card renders it: lists the API leaves null become empty. */
export function toDeckCard(card: DeckCard): ProfileCardData {
  return {
    ...card,
    photos: card.photos ?? [],
    prompts: card.prompts ?? [],
    interests: card.interests ?? [],
  } as ProfileCardData;
}

/** Today's Top Picks with the lists the API leaves null made empty. */
export type TopPicksResult = Omit<TopPicksPage, 'cards' | 'locked'> & {
  cards: ProfileCardData[];
  locked: LikePreview[];
};

export function toTopPicksResult(page: TopPicksPage): TopPicksResult {
  return { ...page, cards: (page.cards ?? []).map(toDeckCard), locked: page.locked ?? [] };
}
