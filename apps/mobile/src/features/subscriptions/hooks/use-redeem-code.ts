import { openRedeemOfferCode } from 'expo-iap';
import { useCallback } from 'react';
import { Linking, Platform } from 'react-native';
import { redeemPromoCode } from '@/core/api/__generated__/subscriptions/subscriptions';
import { attempt, ok, usePending, type Result } from '@/core/api';
import { ignoreError, reportError } from '@/core/observability';

/** Where Play promo codes are redeemed; the code can be typed there (SUB-27). */
const PLAY_REDEEM_URL = 'https://play.google.com/redeem';

/**
 * Redeeming a code (SUB-27, SUB-29): the store's own sheet for App Store offer codes / Play promo
 * codes (the result arrives through `PurchaseSync`), or a server promo code typed in the app.
 */
export function useRedeemCode(onRedeemed: () => void) {
  const { pending, track } = usePending();

  const openStoreSheet = useCallback(async () => {
    if (Platform.OS === 'ios')
      await openRedeemOfferCode().catch((e) => reportError(e, 'subscriptions.redeem'));
    else await Linking.openURL(PLAY_REDEEM_URL).catch(ignoreError('no app handles the Play link'));
  }, []);

  /** Succeeds when the plan was granted; fails with the API error otherwise. */
  const redeemPromo = useCallback(
    (code: string): Promise<Result> =>
      track(async () => {
        const result = await attempt(() => redeemPromoCode({ code }));
        if (!result.ok) return result;
        onRedeemed();
        return ok();
      }),
    [onRedeemed, track],
  );

  return { pending, openStoreSheet, redeemPromo };
}
