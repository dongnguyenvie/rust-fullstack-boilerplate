import { useMutation } from 'villus';
import { RedeemPromoCodeDocument } from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

/** SUB-29: redeem a server promo code; the caller refetches the plan on success. */
export function useRedeemPromo() {
  const redeem = useMutation(RedeemPromoCodeDocument);
  const failure = ref<ApiFailure | null>(null);

  async function run(code: string): Promise<ApiFailure | null> {
    failure.value = null;
    const { data, error } = await redeem.execute({ input: { code } });
    if (error || !data) {
      failure.value = operationFailure(error);
      return failure.value;
    }
    return null;
  }
  return { run, failure };
}
