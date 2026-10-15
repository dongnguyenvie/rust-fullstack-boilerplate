import { useQuery } from 'villus';
import { MatchMeDocument } from '~/graphql';

/** The member's own card on "It's a match" (MAT-10): fetched the first time a match shows. */
export function useMyMatchCard() {
  const query = useQuery({ query: MatchMeDocument, fetchOnMount: false });
  const card = computed(() => query.data.value?.myCardPreview.card ?? null);

  async function load() {
    if (!query.data.value) await query.execute();
  }

  return { card, load };
}
