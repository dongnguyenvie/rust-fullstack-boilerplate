import { useState } from 'react';
import { MarketingEmailConsentDocument, SetMarketingEmailOptInDocument } from '@/graphql';
import { useClient, useQuery } from 'urql';
import { MemberConsentSource } from '@repo/core';
import { fail, ok, readApiError, type Result } from '@/core/graphql';

/** MKT-4: the marketing email consent, off until the member turns it on. */
export function useMarketingEmailOptIn() {
  const client = useClient();
  const [{ data }] = useQuery({ query: MarketingEmailConsentDocument, requestPolicy: 'cache-and-network' });
  const [local, setLocal] = useState<boolean | null>(null);
  const optIn = local ?? data?.marketingEmailConsent.consent.optIn ?? false;

  async function toggle(
    value: boolean,
    source: MemberConsentSource = MemberConsentSource.SETTINGS,
  ): Promise<Result> {
    setLocal(value);
    const result = await client
      .mutation(SetMarketingEmailOptInDocument, { input: { optIn: value, source } })
      .toPromise();
    setLocal(null);
    return result.error ? fail(readApiError(result.error)) : ok();
  }

  return { optIn, loading: !data, toggle };
}
