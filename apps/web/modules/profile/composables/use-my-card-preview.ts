import { useQuery } from 'villus';
import { MyCardPreviewDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';

/** PRO-40: my card exactly as the deck shows it to others. */
export function useMyCardPreview() {
  const query = useQuery({ query: MyCardPreviewDocument, fetchOnMount: false });

  async function load(): Promise<ApiFailure | null> {
    const { error } = await query.execute({ cachePolicy: 'network-only' });
    return error ? operationFailure(error) : null;
  }

  return { card: computed(() => query.data.value?.myCardPreview.card ?? null), load };
}
