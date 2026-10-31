import { myCardPreview } from '~/core/api/__generated__/member/discovery/discovery';
import type { DeckCard } from '~/core/api/__generated__/member/models';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { ref } from 'vue';

/** PRO-40: my card exactly as the deck shows it to others. */
export function useMyCardPreview() {
  const card = ref<DeckCard | null>(null);

  async function refresh(): Promise<ApiFailure | null> {
    try {
      card.value = (await myCardPreview()).card;
      return null;
    } catch (error) {
      return errorFailure(error);
    }
  }

  return { card, refresh };
}
