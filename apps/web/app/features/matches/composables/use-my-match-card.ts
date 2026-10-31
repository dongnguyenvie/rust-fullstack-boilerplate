import { myCardPreview } from '~/core/api/__generated__/member/discovery/discovery';
import type { DeckCard } from '~/core/api/__generated__/member/models';
import { ref } from 'vue';

/** The member's own card on "It's a match" (MAT-10): fetched the first time a match shows. */
export function useMyMatchCard() {
  const card = ref<DeckCard | null>(null);

  async function refresh() {
    if (card.value) return;
    try {
      card.value = (await myCardPreview()).card ?? null;
    } catch {
      // The dialog shows the initial instead of the photo.
    }
  }

  return { card, refresh };
}
