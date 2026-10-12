import { useMutation } from 'villus';
import { RedeemPromoCodeDocument } from '~/graphql';
import { operationFailure } from '~/modules/graphql/graphql-errors';

/** SUB-29: redeem a server promo code; the caller refetches the plan on success. */
export function useRedeemPromo() {
  const redeem = useMutation(RedeemPromoCodeDocument);
  const errorCode = ref<string | null>(null);

  async function run(code: string): Promise<boolean> {
    errorCode.value = null;
    const { data, error } = await redeem.execute({ input: { code } });
    if (error || !data) {
      errorCode.value = operationFailure(error!).code;
      return false;
    }
    return true;
  }
  return { run, errorCode };
}
