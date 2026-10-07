import { openRedeemOfferCode } from 'expo-iap';
import { useCallback, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { useClient } from 'urql';
import { fail, ok, readApiError, type Result } from '@/lib/graphql';
import { RedeemPromoCodeMutation } from './subscriptions.graphql';
import { ignoreError, reportError } from '@/lib/observability';

/** Where Play promo codes are redeemed; the code can be typed there (SUB-27). */
const PLAY_REDEEM_URL = 'https://play.google.com/redeem';

/**
 * Redeeming a code (SUB-27, SUB-29): the store's own sheet for App Store offer codes / Play promo
 * codes (the result arrives through `PurchaseSync`), or a server promo code typed in the app.
 */
export function useRedeemCode(onRedeemed: () => void) {
  const client = useClient();
  const [busy, setBusy] = useState(false);

  const openStoreSheet = useCallback(async () => {
    if (Platform.OS === 'ios') await openRedeemOfferCode().catch((e) => reportError(e, 'subscriptions.redeem'));
    else await Linking.openURL(PLAY_REDEEM_URL).catch(ignoreError('no app handles the Play link'));
  }, []);

  /** Succeeds when the plan was granted; fails with the API error otherwise. */
  const redeemPromo = useCallback(
    async (code: string): Promise<Result> => {
      setBusy(true);
      try {
        const { data, error } = await client.mutation(RedeemPromoCodeMutation, { code }).toPromise();
        if (!data) return fail(readApiError(error));
        onRedeemed();
        return ok();
      } finally {
        setBusy(false);
      }
    },
    [client, onRedeemed],
  );

  return { busy, openStoreSheet, redeemPromo };
}
