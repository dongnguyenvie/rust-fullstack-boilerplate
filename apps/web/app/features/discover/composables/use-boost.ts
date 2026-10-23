import { useMutation, useQuery } from 'villus';
import { DismissBoostSummaryDocument, MyBoostDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { computed } from 'vue';

/** DIS-107: my running Boost, or the summary of the last one until dismissed. */
export function useBoost() {
  const query = useQuery({ query: MyBoostDocument });
  const dismissMutation = useMutation(DismissBoostSummaryDocument);
  const boost = computed(
    () => dismissMutation.data.value?.dismissBoostSummary.boost ?? query.data.value?.myBoost.boost ?? null,
  );

  async function refresh() {
    await query.execute();
  }

  async function dismiss(): Promise<ApiFailure | null> {
    const id = boost.value?.summary?.id;
    if (!id) return null;
    const { error } = await dismissMutation.execute({ input: { id } });
    return error ? operationFailure(error) : null;
  }

  return { boost, refresh, dismiss, dismissing: dismissMutation.isFetching };
}
