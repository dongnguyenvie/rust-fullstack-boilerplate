import { openRedeemOfferCode } from 'expo-iap';
import { useCallback, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { useClient } from 'urql';
import { readAuthError } from '@/features/auth';
import { RedeemPromoCodeMutation } from './subscriptions.graphql';

/** Where Play promo codes are redeemed; the code can be typed there (SUB-27). */
const PLAY_REDEEM_URL = 'https://play.google.com/redeem';

/**
 * Redeeming a code (SUB-27, SUB-29): the store's own sheet for App Store offer codes / Play promo
 * codes (the result arrives through `PurchaseSync`), or a server promo code typed in the app.
 */
export function useRedeemCode(onRedeemed: () => void) {
  const client = useClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openStoreSheet = useCallback(async () => {
    if (Platform.OS === 'ios') await openRedeemOfferCode().catch(() => undefined);
    else await Linking.openURL(PLAY_REDEEM_URL).catch(() => undefined);
  }, []);

  /** Returns true when the plan was granted. `error` holds the API code otherwise. */
  const redeemPromo = useCallback(
    async (code: string): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        const { data, error: failure } = await client.mutation(RedeemPromoCodeMutation, { code }).toPromise();
        if (!data) {
          setError(failure ? readAuthError(failure).code : 'UNKNOWN');
          return false;
        }
        onRedeemed();
        return true;
      } finally {
        setBusy(false);
      }
    },
    [client, onRedeemed],
  );

  return { busy, error, openStoreSheet, redeemPromo };
}
