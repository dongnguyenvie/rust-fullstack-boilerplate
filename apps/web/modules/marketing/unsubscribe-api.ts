import { UnsubscribeMarketingEmailDocument } from '~/graphql';
import { apiRequest } from '~/core/graphql/api-request';
import type { ApiFailure } from '~/core/graphql/graphql-errors';

/** MKT-15: the footer-link opt-out; the signed token is the proof. */
export async function unsubscribeMarketingEmail(token: string): Promise<ApiFailure | null> {
  return (await apiRequest(UnsubscribeMarketingEmailDocument, { input: { token } })).failure;
}
