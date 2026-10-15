import { UnsubscribeMarketingEmailDocument } from '~/graphql';
import { publicQuery } from './public-api';

/** MKT-15: the footer-link opt-out; the signed token is the proof. Throws on failure. */
export async function unsubscribeMarketingEmail(token: string) {
  await publicQuery(UnsubscribeMarketingEmailDocument, { input: { token } });
}
