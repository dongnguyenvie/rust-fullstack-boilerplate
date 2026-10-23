import { useQuery } from 'villus';
import { MatchesMyCardPreviewDocument } from '~/graphql';
import { computed } from 'vue';

/** The member's own card on "It's a match" (MAT-10): fetched the first time a match shows. */
export function useMyMatchCard() {
  const query = useQuery({ query: MatchesMyCardPreviewDocument, fetchOnMount: false });
  const card = computed(() => query.data.value?.myCardPreview.card ?? null);

  async function refresh() {
    if (!query.data.value) await query.execute();
  }

  return { card, refresh };
}
