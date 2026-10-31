import { redeemPromoCode } from '~/core/api/__generated__/member/subscriptions/subscriptions';
import { errorFailure, type ApiFailure } from '~/core/api/api-errors';
import { ref } from 'vue';

/** SUB-29: redeem a server promo code; the caller refetches the plan on success. */
export function useRedeemPromo() {
  const failure = ref<ApiFailure | null>(null);

  async function run(code: string): Promise<ApiFailure | null> {
    failure.value = null;
    try {
      await redeemPromoCode({ code });
      return null;
    } catch (error) {
      failure.value = errorFailure(error);
      return failure.value;
    }
  }
  return { run, failure };
}
