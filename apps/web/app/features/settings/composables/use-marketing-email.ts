import { useMutation, useQuery } from 'villus';
import {
  MarketingEmailConsentDocument,
  MemberConsentSource,
  SetMarketingEmailOptInDocument,
} from '~/graphql';
import { operationFailure, type ApiFailure } from '~/core/graphql/graphql-errors';
import { ref } from 'vue';

/**
 * MKT-4: the marketing email consent. Settings switches it at once and
 * switches back if the save fails; onboarding saves it with source ONBOARDING.
 */
export function useMarketingEmail() {
  const query = useQuery({ query: MarketingEmailConsentDocument, fetchOnMount: false });
  const save = useMutation(SetMarketingEmailOptInDocument);
  const optIn = ref(false);
  const loaded = ref(false);
  const saving = ref(false);

  async function refresh() {
    const result = await query.execute();
    optIn.value = !!result.data?.marketingEmailConsent.consent.optIn;
    loaded.value = !result.error;
  }

  async function choose(
    value: boolean,
    source: MemberConsentSource = MemberConsentSource.SETTINGS,
  ): Promise<ApiFailure | null> {
    const previous = optIn.value;
    optIn.value = value;
    saving.value = true;
    const result = await save.execute({ input: { optIn: value, source } });
    saving.value = false;
    if (result.error || !result.data) {
      optIn.value = previous;
      return operationFailure(result.error);
    }
    optIn.value = result.data.setMarketingEmailOptIn.consent.optIn;
    return null;
  }

  return { optIn, loaded, saving, refresh, choose };
}
